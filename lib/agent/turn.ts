import { z } from "zod";
import {
  categories,
  sentiment,
  type Chat,
  type Action,
  type Turn,
} from "./state";
import { assertOk, config, now, id, publicError } from "../config";
import { answer, unsafe } from "../kb/answer";
import { active } from "../kb/sources";
import type { Run } from "../ai/gemini";
import { parse } from "../resumes/parse";
import { extract, correct, summary, redact } from "../resumes/profile";
import { portal } from "../mcp/client";
import { normalizeJobs } from "../mcp/jobs";
import { prepare, rank } from "../matching/rank";
import { upload, cleanup, type Session } from "../db/store";
import jobs from "../../data/fixtures/jobs.json";
import ranking from "../../config/ranking.json";
export type FileBody = { name: string; mime: string; bytes: Buffer };
const understanding = z.object({
  category: z.enum(categories),
  sentiment,
  route: z.enum(["kb", "jobs", "both"]),
  keyword: z.string().max(60),
});
function localQuestion(q: string): z.infer<typeof understanding> {
  const job =
    /find|search|show|recommend|match/i.test(q) &&
    /jobs?|roles?|openings?/i.test(q) &&
    !/guarantee/i.test(q);
  const kb = /fee|program|course|founder/i.test(q);
  const category = job
    ? 5
    : /compare|difference/i.test(q)
      ? 6
      : /fee|cost|price/i.test(q)
        ? 1
        : /founder|company/i.test(q)
          ? 3
          : /schedule|date|when/i.test(q)
            ? 2
            : /career/i.test(q)
              ? 4
              : kb
                ? 0
                : 8;
  const positive = /thank|helpful|great answer/i.test(q),
    negative = /frustrated|worried|unhelpful|wrong answer/i.test(q);
  return {
    category: categories[category],
    sentiment: {
      tone: negative ? "Negative" : positive ? "Positive" : "Neutral",
      uncertain: !(negative || positive),
      evidence:
        positive || negative
          ? "Explicit tone in this message."
          : "No clear reaction yet.",
    },
    route: job ? (kb ? "both" : "jobs") : "kb",
    keyword: q
      .replace(/find|search|show|recommend|match|jobs?|roles?|openings?/gi, "")
      .trim()
      .slice(0, 60),
  };
}
function resetMatches(c: Chat) {
  delete c.search;
  c.saved = [];
}
const labels = {
  upload: "Review my resume",
  search: "Find jobs",
  preferences: "Update preferences",
  correct: "Correct profile",
  chat: "",
};
export async function turn(
  s: Session,
  a: Action,
  c: Chat,
  run: Run,
  file?: FileBody,
) {
  const last = c.turns.find((t) => t.id === a.target);
  if (a.kind === "delete" || a.kind === "forget") {
    await cleanup(s);
    if (a.kind === "forget") {
      delete c.profile;
      resetMatches(c);
      c.turns = c.turns.flatMap((t) => {
        if (
          !t.profile &&
          !t.search &&
          t.kind !== "upload" &&
          t.kind !== "correct"
        )
          return [t];
        if (!t.usage.length) return [];
        const { id, key, kind, at, category, steps, usage } = t;
        return [
          {
            id,
            key,
            kind,
            at,
            category,
            steps,
            usage,
            user: "Removed resume activity",
            text: "Private details deleted. Usage receipt retained.",
          },
        ];
      });
      c.title = c.turns[0]?.user.slice(0, 55) || "New conversation";
    }
    return;
  }
  if (a.kind === "feedback") {
    assertOk(last && a.rating && !last.error, "Select an assistant response.");
    if (a.rating !== last.rating) {
      last.rating = a.rating;
      last.rated = now();
    }
    return;
  }
  if (a.kind === "save") {
    const key = a.target;
    assertOk(
      key && c.search?.pool.some((j) => j.key === key),
      "Job unavailable.",
    );
    c.saved = c.saved.filter((x) => x !== key);
    if (a.saved) c.saved.push(key);
    return;
  }
  const t: Turn = {
    id: run.message,
    key: a.key,
    kind: a.kind,
    at: now(),
    user: a.kind === "chat" ? a.text || "" : labels[a.kind],
    category: "Resume / jobs",
    text: "",
    steps: run.steps,
    usage: run.events,
  };
  assertOk(t.user, "Type a message.");
  const recent = c.turns
    .filter((t) => t.kind === "chat" && !t.error)
    .slice(-6)
    .map((t) => t.user);
  if (!c.turns.length) c.title = t.user.slice(0, 55);
  c.turns.push(t);
  try {
    if (a.kind === "upload") {
      const doc = await run.step("resume_parse", async () => {
        const body = s.local
          ? file
          : a.object
            ? await upload(s, a.object)
            : null;
        assertOk(body, "Choose a PDF or DOCX.");
        return parse(body.bytes, body.name, body.mime);
      });
      const profile = await extract(run, doc, s.local);
      resetMatches(c);
      c.profile = profile;
      t.profile = profile.version;
      t.text =
        "I found " +
        profile.facts.length +
        " facts. Review the evidence before sharing professional details with Jobs.";
      return;
    }
    if (a.kind === "correct") {
      assertOk(
        c.profile && (!a.text || a.text.length < 65),
        "Check your correction.",
      );
      c.profile = correct(c.profile, a.remove || [], a.text || "", t.id);
      resetMatches(c);
      t.profile = c.profile.version;
      t.text = "Profile updated. Run a new search to use these changes.";
      return;
    }
    if (a.kind === "preferences") {
      const pref = a.pref;
      assertOk(
        pref &&
          Object.values(pref).every((x) => redact(x) === x && !unsafe.test(x)),
        "Check your preferences.",
      );
      const diff = Object.entries(pref)
        .filter(([k, v]) => c.prefs[k as keyof typeof pref] !== v)
        .map(([k, v]) => k + " → " + (v || "Any"))
        .join(", ");
      t.user = "Preferences · " + (diff || "no change");
      await run.step("rank_local", async () => {
        if (c.search) {
          c.search.previous = rank(
            c.search.pool,
            c.profile?.facts || [],
            c.prefs,
          ).map((x) => x.job.key);
          c.search.changed = diff;
          t.search = c.search.id;
        }
        c.prefs = pref;
        c.changes.push({ at: t.at, value: pref, message: t.id });
      });
      t.text = c.search
        ? "Reranked the same retrieved pool. " + diff
        : "Preferences saved for your next search.";
      return;
    }
    let keyword = a.text || c.prefs.role,
      search = a.kind === "search";
    if (a.kind === "chat") {
      const q = t.user;
      const plan =
        s.local || unsafe.test(q)
          ? localQuestion(q)
          : await run.ask(
              "understand_turn",
              "Classify last question and its conversational tone through the last user message. Never infer satisfaction with a future reply. A factual opening is neutral and uncertain. Give a short tone cue without personal details. Jobs requires an explicit request to search, not a question about placement. Return a verbatim role or skill phrase for keyword, otherwise empty.",
              { recent: recent.map(redact), question: redact(q) },
              understanding,
            );
      t.tone = {
        ...plan.sentiment,
        scope: t.id,
        model:
          s.local || unsafe.test(q) ? "Local rules v1" : config().GEMINI_MODEL,
      };
      t.category = plan.category;
      search = plan.route !== "kb" && !unsafe.test(q);
      keyword =
        q.includes(plan.keyword) && plan.keyword ? plan.keyword : c.prefs.role;
      if (plan.route !== "jobs" || !search) {
        t.answer = await answer(run, await active(s.local), q, recent, s.local);
        t.text = t.answer.text;
        if (t.answer.type === "insufficient_evidence")
          t.category = "Unsupported topic";
      }
    }
    if (search) {
      // A typed chat can search by keyword. Sharing the resume requires the review button.
      const profile = a.kind === "search" ? c.profile : undefined;
      if (!profile && !keyword) {
        t.text +=
          "\nWhich role or skill should I search for? You can also upload a resume and select Find matches.";
        return;
      }
      const requests = [];
      if (profile) {
        t.profile = profile.version;
        requests.push({
          name: "search_jobs_by_resume",
          value: summary(profile),
        });
      }
      const extra =
        keyword ||
        c.search?.keyword ||
        profile?.facts.find(
          (f) => f.kind === "skill" && f.strength === "demonstrated",
        )?.value;
      if (
        extra &&
        extra.length <= 65 &&
        redact(extra) === extra &&
        !unsafe.test(extra)
      )
        requests.push({ name: "search_jobs_by_keyword", value: extra });
      assertOk(
        requests.length && requests.every((r) => r.value.trim()),
        "Give a short role or skill.",
      );
      const results = s.local
        ? [{ name: "fixture", data: jobs }]
        : (await portal(run, requests)).results;
      const {
        jobs: raw,
        duplicates,
        invalid,
      } = await run.step("job_normalize", async () => normalizeJobs(results));
      const pool = await prepare(run, raw, s.local);
      if (!pool.length) {
        t.text += "\nNo listings returned. Try another keyword.";
        return;
      }
      await run.step("rank_local", async () => {
        c.search = {
          id: id(),
          profile: c.profile?.version || "none",
          at: now(),
          pool,
          duplicates,
          invalid,
          config: ranking.version,
          keyword: extra,
          preferences: c.prefs,
          previous: [],
        };
        c.saved = c.saved.filter((k) => pool.some((j) => j.key === k));
        t.search = c.search.id;
        t.text +=
          (t.text ? "\n\n" : "") +
          pool.length +
          (s.local
            ? " fictional listings"
            : " listings returned by Alumnx Jobs") +
          ". Open a match to check evidence and unknowns.";
      });
    }
  } catch (e) {
    t.error = true;
    t.text += (t.text ? "\n" : "") + publicError(e);
  }
}
