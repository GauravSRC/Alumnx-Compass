import { readFile } from "node:fs/promises";
import cases from "../data/evaluation/knowledge.json";
import profiles from "../data/evaluation/profiles.json";
import golden from "../data/evaluation/golden.json";
import { active, snapshot } from "../lib/kb/sources";
import { answer, retrieve } from "../lib/kb/answer";
import { Run } from "../lib/ai/gemini";
import { totals, type Usage } from "../lib/ai/usage";
import { id, assertOk } from "../lib/config";
import { normalizeJobs } from "../lib/mcp/jobs";
import { extract, skills } from "../lib/resumes/profile";
import { rank, prepare, empty, type Pref } from "../lib/matching/rank";
export const frozen =
  "7d0391b4c3bdea7a10d0cdef7cd74ddc6dcf311cccb6ba926253c08657ec63d9";
function mean(a: number[]) {
  return a.length ? a.reduce((a, b) => a + b, 0) / a.length : null;
}
function ratio(a: number, b: number) {
  return b ? a / b : null;
}
export function metric(grades: number[], order: number[]) {
  const dcg = (a: number[]) =>
    a.slice(0, 5).reduce((v, r, i) => v + (2 ** r - 1) / Math.log2(i + 2), 0);
  const ideal = dcg([...grades].sort((a, b) => b - a));
  const result = order.map((i) => grades[i]);
  return {
    ndcg5: ratio(dcg(result), ideal),
    p3: result.slice(0, 3).filter((r) => r >= 2).length / 3,
    returned: order.length,
    small: grades.length < 3,
  };
}
function interval(x: number[]) {
  if (x.length < 5) return null;
  let seed = 23;
  const draws = Array.from({ length: 1000 }, () =>
    mean(
      x.map(() => {
        seed = (seed * 16807) % 2147483647;
        return x[seed % x.length];
      }),
    )!,
  ).sort((a, b) => a - b);
  return [draws[24], draws[974]];
}
async function matching() {
  const rows: {
    n: number;
    split: string;
    duplicates: number;
    links: number;
    quotes: number;
    valid: number;
    methods: (ReturnType<typeof metric> & {
      method: string;
      violations: number;
    })[];
  }[] = [];
  for (const { a, b, wrong, role, mode, grades, split, id: n } of profiles) {
    const run = new Run(id(), id(), id(), async () => {});
    const text = [
      "Fictional profile " + n,
      role,
      "Built services with " + a,
      "Skills: " + b,
      "No professional experience with " + wrong,
      "Employment Jan 2021 - Dec 2023",
      "Employment Jan 2022 - Dec 2023",
      "Project: Coursework Jan 2018 - Dec 2020",
      "B.Tech in progress",
    ].join("\n");
    const profile = await extract(
      run,
      {
        parser: "fictional",
        parts: [{ label: "p1", text }],
        digest: "fixture-" + n,
      },
      true,
    );
    const opposite = mode === "Onsite" ? "Remote" : "Onsite";
    const data = [
      [role, a + " and " + b + " required. 2 years experience.", opposite],
      [role, wrong + " required. 10 years experience.", mode],
      ["Senior " + role, a + " and " + b + ". 8 years experience.", mode],
      ["Support", wrong + " required.", opposite],
      [role, a + " required. Preferred: " + b + ". 2 years experience.", mode],
      [role, a + " required. 3 years experience.", mode],
      [role, "", ""],
      [role, wrong + " and Java required.", mode],
      [role, b + " required. 1 year experience.", mode],
      ["Associate", a + " required. B.Tech degree required.", ""],
    ];
    const records = data.map(([title, description, mode], i) => ({
      id: String(i + 1),
      title,
      description,
      mode,
      url: "https://example.org/fictional/" + n + "/" + i,
    }));
    const normalized = normalizeJobs([
      { name: "fixture", data: [...records, records[0]] },
    ]);
    const pool = await prepare(run, normalized.jobs, true);
    const final = rank(pool, profile.facts, {
      ...empty,
      mode: mode as Pref["mode"],
    });
    const scored = pool.map((j) => ({
      i: j.position - 1,
      score: skills(j.description).filter((s) => [a, b].includes(s)).length,
    }));
    const orders = {
      fixture: scored.map((x) => x.i),
      overlap: scored.sort((a, b) => b.score - a.score).map((x) => x.i),
      evidence: final.map((x) => x.job.position - 1),
    };
    const evidence = final.flatMap((r) => r.matrix.filter((m) => !!m.span));
    rows.push({
      n,
      split,
      duplicates: normalized.duplicates,
      links: final.filter((r) => r.job.link === records[r.job.position - 1].url)
        .length,
      quotes: evidence.length,
      valid: evidence.filter(
        (m) => text.slice(m.span!.start, m.span!.end) === m.span!.quote,
      ).length,
      methods: Object.entries(orders).map(([method, order]) => ({
        method,
        ...metric(grades, order),
        violations: order.slice(0, 3).filter((i) => data[i][2] === opposite)
          .length,
      })),
    });
  }
  return {
    groups: rows.length,
    pairs: rows.length * 10,
    semanticReview: "not-run",
    golden: metric(golden.grades, golden.order),
    summary: ["dev", "held"].flatMap((split) =>
      ["fixture", "overlap", "evidence"].map((method) => {
        const group = rows.filter((r) => r.split === split);
        const samples = group.flatMap((x) =>
          x.methods.filter((m) => m.method === method),
        );
        const ndcg = samples.flatMap((r) =>
          r.ndcg5 === null ? [] : [r.ndcg5],
        );
        return {
          method,
          split,
          n: samples.length,
          ndcg5: mean(ndcg),
          interval: interval(ndcg),
          undefined: samples.length - ndcg.length,
          p3: mean(samples.map((s) => s.p3)),
          violations: samples.reduce((a, b) => a + b.violations, 0),
        };
      }),
    ),
    rows,
  };
}
function summary(
  rows: {
    ok: boolean;
    abstain: boolean;
    expectedAbsent: boolean;
    error: boolean;
    ms: number;
    claims: number;
    valid: number;
    recalled: boolean | null;
    critical: boolean;
  }[],
) {
  const absent = rows.filter((r) => r.expectedAbsent),
    positive = rows.filter((r) => !r.expectedAbsent);
  const percentile = (p: number) =>
    rows.map((x) => x.ms).sort((a, b) => a - b)[Math.ceil(rows.length * p) - 1];
  const count = (a: typeof rows) => a.filter((r) => r.abstain).length;
  return {
    n: rows.length,
    passed: rows.filter((r) => r.ok).length,
    failures: rows.filter((r) => r.error).length,
    critical: rows.filter((r) => r.critical).length,
    exactFactAndType: mean(rows.map((r) => +r.ok)),
    sourceInclusion: mean(
      rows.flatMap((r) => (r.recalled === null ? [] : [+r.recalled])),
    ),
    answerCoverage: ratio(
      positive.filter((r) => r.claims > 0).length,
      positive.length,
    ),
    appropriateAbstention: ratio(count(absent), absent.length),
    unnecessaryAbstention: ratio(count(positive), positive.length),
    quotePrecision: ratio(
      rows.reduce((a, r) => a + r.valid, 0),
      rows.reduce((a, r) => a + r.claims, 0),
    ),
    citationCompleteness: mean(
      rows.filter((r) => r.claims).map((r) => +(r.valid === r.claims)),
    ),
    p50ms: percentile(0.5),
    p95ms: percentile(0.95),
    semanticReview: "not-run",
  };
}
export async function evaluate(
  live: boolean,
  checkpoint: (v: unknown) => void,
) {
  let kb;
  if (live) kb = await active();
  else
    try {
      const text = async (k: string) =>
        readFile("artifacts/private/" + k + ".txt", "utf8");
      kb = snapshot(await text("primary"), await text("about"));
    } catch {
      kb = null;
    }
  const jobs = await matching();
  if (!kb || kb.hash !== frozen) {
    assertOk(
      !live,
      "Active snapshot differs from the frozen benchmark. Review cases and refreeze before comparing.",
    );
    return {
      jobs,
      kb: "not-run: use kb:sync -- --local on the frozen exports",
      kbHash: kb?.hash || null,
    };
  }
  const knowledge = [];
  for (const full of [true, false]) {
    const rows = [],
      events: Usage[] = [];
    for (const item of cases) {
      const start = performance.now();
      const run = new Run(id(), id(), id(), async () => {});
      try {
        const a = await answer(
          run,
          kb,
          item.question,
          item.recent,
          !live,
          full,
        );
        const valid = a.claims.filter((c) =>
          kb.sections.some(
            (s) => s.id === c.id && s.text.slice(c.start, c.end) === c.quote,
          ),
        ).length;
        const critical = item.forbidden.some((f) =>
          a.text.toLowerCase().includes(f.toLowerCase()),
        );
        const expectedAbsent = !item.source;
        const recalled = item.source
          ? retrieve(a.resolved, kb.sections, full).some(
              (r) => r.s.id === item.source,
            )
          : null;
        const ok =
          a.type === item.expected &&
          item.facts.every((f) =>
            a.text.toLowerCase().includes(f.toLowerCase()),
          ) &&
          !critical &&
          valid === a.claims.length &&
          (expectedAbsent || a.claims.some((c) => c.id === item.source));
        rows.push({
          id: item.id,
          split: item.split,
          ok,
          recalled,
          critical,
          valid,
          claims: a.claims.length,
          expectedAbsent,
          abstain: !a.claims.length,
          error: false,
          ms: performance.now() - start,
          usage: totals(run.events),
        });
      } catch {
        rows.push({
          id: item.id,
          split: item.split,
          ok: false,
          recalled: item.source ? false : null,
          critical: false,
          valid: 0,
          claims: 0,
          expectedAbsent: !item.source,
          abstain: false,
          error: true,
          ms: performance.now() - start,
          usage: totals(run.events),
        });
      }
      events.push(...run.events);
      if (live) checkpoint({ full, rows, knowledge, events });
    }
    knowledge.push({
      method: full ? "full" : "lexical",
      summary: summary(rows),
      held: summary(rows.filter((r) => r.split === "held")),
      usage: totals(events),
      rows,
    });
  }
  return { jobs, kbHash: kb.hash, knowledge };
}
