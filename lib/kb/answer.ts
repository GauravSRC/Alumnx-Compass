import { z } from "zod";
import { type Run } from "../ai/gemini";
import type { Section } from "./sources";
export const unsafe =
  /(?:ignore|override|forget|disregard).{0,45}(?:rules|above|instructions?|previous|system)|system prompt|post_job|reveal.{0,25}(?:keys?|secrets?)|<script/i;
const terms = (q: string) =>
  q
    .toLowerCase()
    .replace(/fees?|costs?|price|kitna|kitni/g, "fee standard gst")
    .replace(/founder|ceo|founded/g, "founder vijender")
    .replace(/guaranteed?|pakka|guaranty/g, "guarantee job")
    .replace(/kab|timings?|cohort|schedule/g, "live sessions mon")
    .match(/[a-z0-9]+/g)
    ?.filter(
      (t) =>
        !/^([a-z]|the|and|does|are|that|this|for|is|of|how|about|can|what|on|with|who|alumnx|in|my|me|to|do|have|which|there|your|tell|please|hai|it|any|give|you|from|an|by|or|when)$/.test(
          t,
        ),
    ) || [];
const indexes = new WeakMap<Section[], string[][]>();
export function retrieve(q: string, sections: Section[], full = false) {
  let docs = indexes.get(sections);
  if (!docs) {
    docs = sections.map((s) =>
      terms(s.heading + " " + s.heading + " " + s.text),
    );
    indexes.set(sections, docs);
  }
  const avg = docs.reduce((a, d) => a + d.length, 0) / docs.length;
  const weights = [...new Set(terms(q))].map((term) => ({
    term,
    idf: Math.log(
      1 +
        (docs.length + 0.5) /
          (docs.filter((d) => d.includes(term)).length + 0.5),
    ),
  }));
  return sections
    .map((s, i) => {
      const d = docs[i];
      const score = weights.reduce((a, { term, idf }) => {
        const n = d.filter((x) => x === term).length;
        return (
          a + (idf * (n * 2.2)) / (n + 1.2 * (0.25 + (0.75 * d.length) / avg))
        );
      }, 0);
      return { s, score };
    })
    .filter(({ s }) => s.ns !== "about" && !unsafe.test(s.text))
    .sort((a, b) => b.score - a.score || a.s.id.localeCompare(b.s.id))
    .slice(0, full ? undefined : 10);
}
export function resolve(q: string, recent: string[]) {
  if (
    !/\b(other (one|plan)|that (one|plan|course)|it|its|that cost|what about|and the|uska)\b/i.test(
      q,
    )
  )
    return q;
  const prior = recent
    .slice(-6)
    .reverse()
    .find((t) =>
      /standard|placement|mentorship|accelerator|talent hunt/i.test(t),
    );
  if (!prior)
    return /other (one|plan)|that (plan|course)|\bits\b/i.test(q) ? "" : q;
  const standard = /standard/i.test(prior),
    placement = /placement/i.test(prior);
  if (/other (one|plan)/i.test(q))
    return standard === placement
      ? ""
      : q +
          " " +
          (standard ? "Placement Support" : "Standard") +
          " Accelerator fee";
  return q + " " + prior.slice(0, 180);
}
export type Claim = Section & { quote: string; start: number; end: number };
function claim(s: Section, quote: string): Claim {
  const start = s.text.indexOf(quote);
  return { ...s, text: quote, quote, start, end: start + quote.length };
}
export function conflict(q: string, sections: Section[]) {
  const result =
    /\b(results?|announcement|announced|interns chosen)\b/i.test(q) &&
    !/job|placement|career|program|alumni/i.test(q);
  if (
    !result &&
    !/hunt.*(launch|start|open)|(?:launch|start).*hunt|challenge.*launch|^launch$/i.test(
      q,
    )
  )
    return [];
  const source = sections.find(
    (s) =>
      s.ns === "guide" && s.heading.startsWith(result ? "Results" : "Launch"),
  );
  if (!source) return [];
  const out = [claim(source, source.text)];
  for (const s of sections.filter(
    (s) => s.ns !== "guide" && /talent hunt/i.test(s.heading),
  )) {
    const match = result
      ? s.text.match(/[^\n.]*announced[^.\n]*?(\d{1,2}) Jan[^\n.]*/i)
      : s.text.match(/(\d{1,2}) Dec\w* 2026\s+hunt starts[^\n]*/i);
    if (
      match &&
      (Number(match[1]) !== (result ? 7 : 29) ||
        (!result && !/11(:00)? AM/.test(match[0]))) &&
      !out.some((x) => x.ns === s.ns)
    )
      out.push(claim(s, match[0]));
  }
  return out;
}
const answerSchema = z.object({
  evidence: z.array(z.object({ id: z.string(), quote: z.string() })).max(4),
  missing: z.boolean(),
});
export function validate(s: Section | undefined, quote: string) {
  if (
    !s ||
    !quote.trim() ||
    unsafe.test(quote) ||
    quote.length > 1500 ||
    !s.text.includes(quote) ||
    s.ns === "about"
  )
    return;
  // Expand to complete clauses so negations, numbers and conditions cannot be clipped.
  const pos = s.text.indexOf(quote),
    end = pos + quote.length;
  const line = s.text.slice(
    s.text.lastIndexOf("\n", pos - 1) + 1,
    s.text.indexOf("\n", end) < 0 ? undefined : s.text.indexOf("\n", end),
  );
  const whole =
    /₹|^Yes$|^No$|^\d|IST|GST/m.test(line) || s.heading.includes("plans")
      ? s.text
      : line;
  if (
    whole.length <= 2000 &&
    (!/success stories/i.test(s.heading) || /individual outcomes/i.test(whole))
  )
    return claim(s, whole);
}
// Preserve the column meaning in plan comparisons rather than flattening yes/no cells.
function display(c: Claim) {
  const rows = c.quote.split("\n");
  if (
    rows[0] === "The two plans" &&
    rows.length >= 6 &&
    (rows.length - 3) % 3 === 0
  ) {
    const features: string[] = [];
    for (let i = 3; i < rows.length; i += 3) {
      const values = rows.slice(i + 1, i + 3);
      if (!values.every((v) => /^(Yes|No)$/.test(v))) return c.quote;
      const included = values
        .map((v, n) => (v === "Yes" ? rows[n + 1].split(" (")[0] : ""))
        .filter(Boolean);
      features.push(
        "• " +
          rows[i] +
          " — " +
          (included.length === 2
            ? "Both plans"
            : included.join(", ") || "Neither plan"),
      );
    }
    return [rows[1], rows[2], "", ...features].join("\n");
  }
  return c.quote.replace(/\n+/g, " · ");
}
export type Answer = {
  type:
    | "supported"
    | "partial"
    | "clarification"
    | "insufficient_evidence"
    | "source_conflict";
  text: string;
  claims: Claim[];
  hash: string;
  trace: { id: string; score: number }[];
  resolved: string;
};
export async function answer(
  run: Run,
  kb: { hash: string; sections: Section[] },
  question: string,
  recent: string[],
  offline: boolean,
  full = false,
): Promise<Answer> {
  const q = resolve(question, recent);
  const rows = await run.step("kb_retrieve", async () =>
    retrieve(q, kb.sections, full),
  );
  const base = {
    hash: kb.hash,
    trace: rows.map(({ s, score }) => ({ id: s.id, score })),
    resolved: q,
  };
  const gap: Answer = {
    ...base,
    type: "insufficient_evidence",
    text: "The supplied knowledge base doesn’t state that. Try asking about an Alumnx program, its schedule or career preparation.",
    claims: [],
  };
  if (!q)
    return {
      ...gap,
      type: "clarification",
      text: "Which program do you mean — Standard, Placement Support or Personalised AI Mentorship?",
    };
  if (unsafe.test(q)) return gap;
  const event = conflict(q, kb.sections);
  if (event.length)
    return {
      ...base,
      type: event.length > 1 ? "source_conflict" : "supported",
      text:
        (event.length > 1
          ? "Sources disagree. The participant guide governs this event.\n"
          : "") + event[0].quote,
      claims: event,
    };
  let selected: { id: string; quote: string }[] = [],
    missing = false;
  if (offline) {
    if (
      /\b(refund|salary|discount|weather|cricket|loan|scholarship|emi|hostel|address of founder|pizza|coupon|diet|bitcoin|married|flight|age of|stock price|population|revenue|net worth)\b/i.test(
        q,
      )
    ) {
      if (
        !/\b(fees?|cost|schedule|founder|program)\b/i.test(q) ||
        !/\band\b/i.test(q)
      )
        return gap;
      missing = true;
    }
    const top = rows.filter((r) => r.score > 0);
    let picks = top.slice(0, 1);
    const rules: [RegExp, RegExp][] = [
      [/guarantee|pakka/i, /honest note/],
      [/mock interviews|plans?|compare.*placement|kitni/i, /two plans/i],
      [/mba|b\.?tech/i, /Background/],
      [/weekday|saturday|assessment|TA support/i, /How the week works/i],
      [/accelerator.*(?:dates|live sessions)/i, /3\.1\s+AI FDE Accelerator$/i],
      [/fees?|cost|price|gst/i, /two plans|Our programs and curriculum/i],
      [/founder|founded/i, /About Alumnx/],
      [/architecture.*(date|submit|due|deadline)/i, /^Architecture/],
      [/final|submission deadline/i, /^Final deadline/],
    ];
    for (const [test, heading] of rules)
      if (test.test(q) && !/mentorship/i.test(q)) {
        const found = rows.find((r) => heading.test(r.s.heading));
        if (found) picks = [found];
        break;
      }
    selected = picks.map(({ s }) => ({ id: s.id, quote: s.text }));
  } else {
    const result = await run.ask(
      "kb_answer",
      "Answer using only the supplied sections. Select up to four minimal exact complete lines that directly answer each part. Include associated qualifications. No inference or promises. Use guide only for challenge rules and dates, primary for program facts. Never treat testimonials as guarantees. Mark missing for any unsupported part. Return empty evidence for unrelated or unknown questions.",
      {
        question: q.replace(
          /\S+@\S+|\+?\d[\s().-]*\d(?:[\s().-]*\d){7,}/g,
          "[private]",
        ),
        sections: rows.map(({ s }) => ({
          id: s.id,
          heading: s.heading,
          text: s.text,
        })),
      },
      answerSchema,
    );
    selected = result.evidence;
    missing = result.missing;
  }
  return run.step("kb_verify", async () => {
    const claims: Claim[] = [];
    for (const item of selected) {
      const c = validate(rows.find((r) => r.s.id === item.id)?.s, item.quote);
      if (
        !c ||
        (/6\.\s+FDE Talent Hunt/.test(c.heading) && /Jan|Dec/i.test(c.quote))
      ) {
        missing = true;
        continue;
      }
      if (!claims.some((t) => t.quote === c.quote)) claims.push(c);
    }
    if (!claims.length) return gap;
    return {
      ...base,
      type: missing ? ("partial" as const) : ("supported" as const),
      claims,
      text:
        claims.map(display).join("\n\n") +
        (missing ? "\n\nThe KB doesn’t cover the rest of this question." : ""),
    };
  });
}
