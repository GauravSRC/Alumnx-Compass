import { z } from "zod";
import ranking from "../../config/ranking.json";
import type { Job } from "../mcp/jobs";
import { experience, negative, skills, type Fact } from "../resumes/profile";
import type { Run } from "../ai/gemini";
export const preference = z.object({
  mode: z.enum(["Any", "Remote", "Onsite", "Hybrid"]),
  location: z.string().trim().max(70),
  role: z.string().trim().max(70),
  availability: z.string().trim().max(60),
});
export type Pref = z.infer<typeof preference>;
export const empty: Pref = {
  mode: "Any",
  location: "",
  role: "",
  availability: "",
};
export type Requirement = {
  name: string;
  quote: string;
  preferred: boolean;
  kind: "skill" | "task" | "degree";
};
export type Candidate = Job & {
  requirements: Requirement[];
  work: string;
  years: number | null;
  yearClause?: string;
  timing?: string;
  level?: string;
  contract?: string;
};
export function requirements(j: Job): Candidate {
  const requirements: Requirement[] = [];
  const text = [j.mode, j.description].join("\n");
  for (const quote of text.split(/[\n;]|\. /).filter(Boolean)) {
    if (negative(quote) || quote.length > 800) continue;
    const preferred = /preferred|bonus|nice to have|optional/i.test(quote);
    for (const name of skills(quote))
      requirements.push({ name, quote, preferred, kind: "skill" });
    const degree = quote.match(/b\.?tech|bachelor|master|phd|degree/i);
    if (degree)
      requirements.push({ name: degree[0], quote, preferred, kind: "degree" });
  }
  const yearClause = text
    .split(/[\n;]|\. /)
    .find((line) => /\d\+?\s*(?:years?|yrs?)\b/i.test(line));
  const years = yearClause?.match(
    /\b(\d{1,2})(?:\s*[-–]\s*\d{1,2})?\+?\s*(?:years?|yrs?)\b/i,
  );
  const modes = new Set(
    [...text.toLowerCase().matchAll(/\b(remote|on[- ]?site|hybrid)\b/g)].map(
      (m) => m[1].replace(/[- ]/, ""),
    ),
  );
  return {
    ...j,
    requirements,
    work:
      modes.size === 1 &&
      !/(no|not|without)\s+(remote|hybrid|on[- ]?site)/i.test(text)
        ? [...modes][0]
        : "",
    years:
      years &&
      yearClause &&
      !negative(yearClause) &&
      !/preferred|up to|optional|founded|since/i.test(yearClause)
        ? Number(years[1])
        : null,
    yearClause,
    timing: text.match(/\b(immediate(?: joining)?|start date[^\n;]*)/i)?.[0],
    level: j.title.match(/junior|senior|entry.level|intern|lead/i)?.[0],
    contract: text.match(/\b(full.time|part.time|contract|internship)\b/i)?.[0],
  };
}
export async function prepare(run: Run, jobs: Job[], offline: boolean) {
  const pool = jobs.map(requirements);
  if (!offline && jobs.length) {
    const output = await run.ask(
      "job_normalize_match",
      "Extract the most important explicit tasks and required or preferred technical skills. Use exact quote and literal skill or task name within it. Exclude negations, responsibilities of other roles and unstated requirements. Up to three per listing.",
      jobs.slice(0, 15).map((j, index) => ({
        index,
        title: j.title,
        text: j.description.slice(0, 950),
      })),
      z.object({
        items: z
          .array(
            z.object({
              index: z.number().int(),
              name: z.string(),
              quote: z.string(),
              preferred: z.boolean(),
              kind: z.enum(["task", "skill"]),
            }),
          )
          .max(45),
      }),
    );
    for (const { index, ...r } of output.items) {
      const j = pool[index];
      if (
        !j ||
        !r.name.trim() ||
        !r.quote.includes(r.name) ||
        !j.description.includes(r.quote) ||
        r.quote.length > 400 ||
        j.requirements.some(
          (x) => x.name.toLowerCase() === r.name.toLowerCase(),
        )
      )
        continue;
      const line = j.description.split("\n").find((x) => x.includes(r.quote));
      if (line && !negative(line) && line.length <= 800)
        j.requirements.push({ ...r, quote: line.slice(0, 800) });
    }
  }
  return pool;
}
export function interval(
  values: Record<keyof typeof ranking.weights, number | null | "na">,
) {
  let known = 0,
    weight = 0,
    sum = 0;
  for (const k of Object.keys(values) as (keyof typeof values)[]) {
    const x = values[k],
      w = ranking.weights[k];
    if (x === "na") continue;
    weight += w;
    if (x !== null) {
      known += w;
      sum += Math.min(1, Math.max(0, x)) * w;
    }
  }
  return {
    lower: known ? sum / weight : null,
    upper: known ? (sum + weight - known) / weight : null,
    coverage: weight ? known / weight : 0,
  };
}
const words = (t: string): string[] =>
  t.toLowerCase().match(/[a-z0-9+#]+/g) || [];
const similarity = (a: string, b: string) => {
  const terms = words(a);
  return terms.length
    ? terms.filter((w) => words(b).includes(w)).length / terms.length
    : 0;
};
function evidence(r: Requirement, facts: Fact[]) {
  const hit = facts.find((f) =>
    r.kind === "degree"
      ? f.kind === "degree" &&
        f.value.toLowerCase().includes(r.name.toLowerCase())
      : r.kind === "skill"
        ? f.kind === "skill" && f.value.toLowerCase() === r.name.toLowerCase()
        : similarity(r.name, f.quote) === 1,
  );
  const related =
    !hit && r.kind === "task" && words(r.name).length > 1
      ? facts.find(
          (f) =>
            f.strength !== "contradicted" && similarity(r.name, f.quote) >= 0.5,
        )
      : undefined;
  const status = hit
    ? r.kind === "degree" && /pursuing|in progress|expected/i.test(hit.quote)
      ? "unknown"
      : hit.strength
    : related
      ? "adjacent"
      : "not_evidenced";
  return {
    ...r,
    status,
    span: hit || related,
    points: status === "unknown" ? null : ranking.evidence[status],
  };
}
export function match(j: Candidate, facts: Fact[], pref: Pref) {
  const matrix = j.requirements.map((r) => evidence(r, facts));
  const mean = (preferred: boolean) => {
    const rows = matrix.filter((m) => m.preferred === preferred);
    return rows.length && rows.every((r) => r.points !== null)
      ? rows.reduce((a, m) => a + (m.points ?? 0), 0) / rows.length
      : null;
  };
  const months = experience(facts);
  const exp =
    j.years === null || months === null
      ? null
      : Math.min(1, months / Math.max(1, j.years * 12));
  const constraints: {
    field: string;
    result: "compatible" | "incompatible" | "unknown";
    reason: string;
  }[] = [];
  function check(field: string, user: string, supplied: string, strict = true) {
    if (!user) return;
    const same = supplied.toLowerCase().includes(user.toLowerCase());
    constraints.push({
      field,
      result: !supplied
        ? "unknown"
        : same
          ? "compatible"
          : strict
            ? "incompatible"
            : "unknown",
      reason: user + " / " + (supplied || "unspecified"),
    });
  }
  check("Work mode", pref.mode === "Any" ? "" : pref.mode, j.work);
  check("Location", pref.location, j.location, j.work !== "remote");
  check("Availability", pref.availability, j.timing || "", false);
  const roles = facts.filter(
    (f) => f.kind === "role" && f.strength !== "contradicted",
  );
  const components = {
    required: mean(false),
    preferred: mean(true),
    role: pref.role
      ? similarity(pref.role, j.title)
      : roles.length
        ? Math.max(...roles.map((f) => similarity(j.title, f.value)))
        : null,
    experience: exp,
    preferences: !constraints.length
      ? ("na" as const)
      : constraints.some((c) => c.result === "unknown")
        ? null
        : Number(constraints.every((c) => c.result === "compatible")),
  };
  if (j.years !== null)
    constraints.push({
      field: "Professional experience",
      result: exp === 1 ? "compatible" : "unknown",
      reason: (months ?? "Unknown") + " evidenced months / " + j.yearClause,
    });
  for (const m of matrix.filter((r) => r.kind === "degree" && !r.preferred))
    constraints.push({
      field: "Qualification",
      result:
        m.span &&
        m.status === "stated" &&
        /completed|graduated/i.test(m.span.quote)
          ? "compatible"
          : "unknown",
      reason: m.quote,
    });
  const fit = interval(components);
  const group = constraints.some((c) => c.result === "incompatible")
    ? 2
    : fit.coverage < ranking.minimumCoverage ||
        constraints.some((c) => c.result === "unknown")
      ? 1
      : 0;
  return { job: j, matrix, constraints, components, fit, group };
}
export function rank(pool: Candidate[], facts: Fact[], pref: Pref) {
  return pool
    .map((j) => match(j, facts, pref))
    .sort(
      (a, b) =>
        a.group - b.group ||
        (b.fit.lower ?? -1) - (a.fit.lower ?? -1) ||
        b.fit.coverage - a.fit.coverage ||
        a.job.position - b.job.position ||
        a.job.key.localeCompare(b.job.key),
    );
}
export function clarify(pool: Candidate[], facts: Fact[], pref: Pref) {
  if (pref.mode !== "Any") return false;
  const before = rank(pool, facts, pref).slice(0, 3);
  return (["Onsite", "Remote", "Hybrid"] as const).some((mode) =>
    rank(pool, facts, { ...pref, mode })
      .slice(0, 3)
      .some(
        (v, i) =>
          v.job.key !== before[i].job.key ||
          (v.group === 2 && before[i].group !== 2),
      ),
  );
}
