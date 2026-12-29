import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { prepare, rank, empty } from "../lib/matching/rank";
import { normalizeJobs } from "../lib/mcp/jobs";
import { portal } from "../lib/mcp/client";
import { Run } from "../lib/ai/gemini";
import { assertOk, id } from "../lib/config";
import { extract, skills, summary } from "../lib/resumes/profile";
import { types, parse } from "../lib/resumes/parse";
import { hash } from "../lib/kb/sources";
import { makePDF } from "./fixtures";
import { metric } from "./eval";
const folder = "artifacts/private/";
const names = ["original", "overlap", "evidence"] as const;
const orders = z.object({
  original: z.array(z.number().int()),
  overlap: z.array(z.number().int()),
  evidence: z.array(z.number().int()),
});
const labels = z.array(
  z.object({
    key: z.string(),
    grade: z.number().int().min(0).max(3).nullable(),
  }),
);
export function judge(
  keys: string[],
  ranking: z.infer<typeof orders>,
  reviews: z.infer<typeof labels>,
) {
  const byKey = new Map(reviews.map((r) => [r.key, r.grade]));
  assertOk(
    byKey.size === keys.length &&
      reviews.length === keys.length &&
      keys.every((k) => byKey.has(k)),
    "Keep exactly one grade per frozen job.",
  );
  const grades = keys.map((k) => byKey.get(k) ?? null);
  const known = grades.filter((x): x is number => x !== null);
  for (const name of names) {
    const positions = ranking[name];
    assertOk(
      positions.length === keys.length &&
        new Set(positions).size === keys.length &&
        positions.every((i) => i >= 0 && i < keys.length),
      "Invalid frozen order.",
    );
  }
  return {
    size: keys.length,
    judged: known.length,
    coverage: known.length / keys.length,
    methods:
      known.length === keys.length
        ? names.map((name) => ({ name, ...metric(known, ranking[name]) }))
        : null,
  };
}
export async function freeze() {
  const run = new Run(id(), id(), id(), async () => {});
  run.record = async () =>
    writeFile(
      folder + "freeze-usage-" + run.key + ".json",
      JSON.stringify(run.events),
    );
  const p = await extract(
    run,
    await parse(await makePDF(), "fictional.pdf", types.pdf),
    false,
  );
  const results = await portal(run, [
    { name: "search_jobs_by_resume", value: summary(p) },
    { name: "search_jobs_by_keyword", value: "Software Engineer" },
  ]);
  const base = normalizeJobs([results.results[0]]),
    expanded = normalizeJobs(results.results);
  assertOk(base.jobs.length, "No resume candidates to judge.");
  const pool = await prepare(run, base.jobs, false);
  const keys = pool.map((j) => j.key);
  const matches = rank(pool, p.facts, empty);
  const keywordOnly = expanded.jobs.length - pool.length;
  const ranking = {
    original: keys.map((_, i) => i),
    overlap: pool
      .map((j, i) => ({
        i,
        count: skills(j.description).filter((s) =>
          p.facts.some((f) => f.kind === "skill" && f.value === s),
        ).length,
      }))
      .sort((a, b) => b.count - a.count)
      .map((x) => x.i),
    evidence: matches.map((x) => keys.indexOf(x.job.key)),
  };
  const snapshot = JSON.stringify({
    keys,
    ranking,
    matches,
    keywordOnly,
    profile: p.facts,
  });
  const fingerprint = hash(snapshot);
  const path = folder + fingerprint;
  await writeFile(path + ".pool.json", snapshot, { flag: "wx" });
  await writeFile(
    path + ".grades.json",
    JSON.stringify(
      pool
        .map(({ key, title, company, description, mode, location }) => ({
          key,
          title,
          company,
          description,
          mode,
          location,
          grade: null,
        }))
        .sort((a, b) => a.key.localeCompare(b.key)),
      null,
      2,
    ),
    { flag: "wx" },
  );
  return {
    fingerprint,
    judged: 0,
    candidates: keys.length,
    additionalKeywordCandidates: keywordOnly,
    attempts: run.events.length,
  };
}
export async function review(h?: string) {
  assertOk(
    h && /^[a-f0-9]{64}$/.test(h),
    "Use --pool followed by the fingerprint from jobs:freeze.",
  );
  const path = folder + h;
  const snapshot = await readFile(path + ".pool.json", "utf8");
  assertOk(
    hash(snapshot) === h,
    "Pool changed. Restore the original snapshot.",
  );
  const { keys, ranking } = z
    .object({ keys: z.array(z.string()).min(1), ranking: orders })
    .parse(JSON.parse(snapshot));
  return {
    fingerprint: h,
    ...judge(
      keys,
      ranking,
      labels.parse(JSON.parse(await readFile(path + ".grades.json", "utf8"))),
    ),
  };
}
