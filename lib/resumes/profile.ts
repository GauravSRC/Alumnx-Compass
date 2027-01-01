import { z } from "zod";
import type { parse, Part } from "./parse";
import { id, now, assertOk, unsafe } from "../common";
import type { Run } from "../ai/gemini";
const dictionary: Record<string, string[]> = {
  JavaScript: ["js"],
  PostgreSQL: ["postgres"],
  NLP: ["natural language processing"],
  "Node.js": ["nodejs"],
  React: ["react.js", "reactjs"],
  TypeScript: ["ts"],
  ML: ["machine learning"],
  LLM: ["llms"],
  Python: [],
  Java: [],
  SQL: [],
  Docker: [],
  AWS: [],
  Kubernetes: ["k8s"],
  RAG: [],
  MCP: [],
  Git: [],
  LangChain: [],
  TensorFlow: [],
  PyTorch: [],
  Excel: [],
  Tableau: [],
  Figma: [],
  CSS: [],
  HTML: [],
  Rust: [],
  Go: [],
  Django: [],
  FastAPI: [],
  Linux: [],
  Azure: [],
  Spark: [],
  Pandas: [],
  Sales: [],
  Marketing: [],
  Analytics: [],
  Testing: [],
  Spring: [],
  "C++": [],
  GCP: [],
  MongoDB: [],
  Angular: [],
  Vue: [],
  PowerBI: ["power bi"],
};
export const skills = (s: string) =>
  Object.keys(dictionary).filter((k) =>
    [k, ...dictionary[k]].some((alias) =>
      new RegExp(
        "(?<![a-z0-9])" + alias.replace(/[.+]/g, "\\$&") + "(?![a-z0-9])",
        "i",
      ).test(s),
    ),
  );
export const negative = (s: string) =>
  /\b(no|without|never|not|lack|lacking|haven't|didn't|cannot|unfamiliar|learning only)\b/i.test(
    s,
  );
const kinds = z.enum([
  "skill",
  "role",
  "employment",
  "internship",
  "project",
  "degree",
  "authorization",
  "location",
  "task",
]);
export type Fact = {
  id: string;
  kind: z.infer<typeof kinds>;
  value: string;
  quote: string;
  label: string;
  start: number;
  end: number;
  document: string;
  strength: "demonstrated" | "stated" | "contradicted";
  uncertain: boolean;
};
type Document = Awaited<ReturnType<typeof parse>>;
export type Profile = Document & {
  version: string;
  original: Fact[];
  facts: Fact[];
  changes: { message: string; at: string; remove: string[]; add: string }[];
};
export function redact(s: string) {
  return s
    .replace(
      /\b\S+@\S+\b|https?:\/\/\S+|\+?\d[\s().-]*\d(?:[\s().-]*\d){7,}/gi,
      "[private]",
    )
    .split("\n")
    .filter(
      (line) =>
        !unsafe.test(line) &&
        !/\b(name|address|caste|religion|gender|age|disability|marital|street|road|apartment|date of birth|male|female)\b/i.test(
          line,
        ),
    )
    .join("\n");
}
function lines(parts: Part[], digest: string) {
  return parts
    .flatMap((p) =>
      [...p.text.matchAll(/[^\n]+/g)].map((m) => ({
        quote: m[0],
        label: p.label,
        start: m.index,
        end: m.index + m[0].length,
        document: digest,
      })),
    )
    .filter(
      (x) =>
        x.quote.length <= 500 &&
        !unsafe.test(x.quote) &&
        redact(x.quote) === x.quote,
    );
}
export async function extract(
  run: Run | null,
  doc: Document,
  offline: boolean,
): Promise<Profile> {
  const rows = lines(doc.parts, doc.digest);
  const facts: Fact[] = [];
  function add(
    i: number,
    kind: Fact["kind"],
    value: string,
    uncertain = false,
  ) {
    const row = rows[i];
    if (
      !row ||
      facts.some(
        (f) =>
          f.label === row.label &&
          f.quote === row.quote &&
          f.kind === kind &&
          f.value === value,
      )
    )
      return;
    facts.push({
      ...row,
      id: id(),
      kind,
      value,
      uncertain,
      strength: negative(row.quote)
        ? "contradicted"
        : /\b(built|implemented|developed|created|shipped|designed|deployed|maintained|managed|wrote|tested)\b/i.test(
              row.quote,
            )
          ? "demonstrated"
          : "stated",
    });
  }
  rows.forEach(({ quote: s }, i) => {
    for (const k of skills(s)) add(i, "skill", k);
    if (/intern(ship)?\b/i.test(s)) add(i, "internship", s);
    else if (/project|coursework/i.test(s)) add(i, "project", s);
    else if (/\bemployment|full[- ]time|professional experience/i.test(s))
      add(i, "employment", s);
    if (/b\.?tech|m\.?tech|degree|bachelor|master|b\.?sc|phd/i.test(s))
      add(i, "degree", s);
    if (
      /\b(engineer|developer|designer|analyst|scientist|manager|architect)\b/i.test(
        s,
      )
    )
      add(i, "role", s);
    if (/work authori[sz]ation|work permit/i.test(s))
      add(i, "authorization", s);
    if (/^location:/i.test(s)) add(i, "location", s);
  });
  if (!offline) {
    assertOk(run, "Live profile extraction requires a server run.");
    const input = rows
      .map((r, index) => ({ index, line: r.quote }))
      .filter((r) => r.index > 0 || skills(r.line).length > 0)
      .slice(0, 150);
    const result = await run.ask(
      "resume_extract",
      "Label professional lines only. Employment requires explicit professional work. Never infer dates or graduation, personal attributes or work availability. For a skill use a single literal technical term. All values must be exact substrings.",
      input,
      z.object({
        items: z
          .array(
            z.object({
              index: z.number().int(),
              kind: kinds,
              value: z.string(),
            }),
          )
          .max(45),
      }),
    );
    for (const item of result.items)
      if (
        input.some(
          (r) => r.index === item.index && r.line.includes(item.value),
        ) &&
        item.value.trim()
      )
        add(item.index, item.kind, item.value, true);
  }
  assertOk(
    facts.length,
    "No supported experience found. Include explicit skills and roles.",
  );
  const original = facts.slice(0, 120);
  return { ...doc, version: id(), original, facts: original, changes: [] };
}
export function correct(
  p: Profile,
  remove: string[],
  add: string,
  message: string,
) {
  assertOk(
    remove.every((k) => p.facts.some((f) => f.id === k)) &&
      (!add || (!unsafe.test(add) && redact(add) === add)),
    "Check the selected facts and remove private details.",
  );
  const facts = p.facts.filter((f) => !remove.includes(f.id));
  if (add) assertOk(skills(add).length <= 1, "Add one skill at a time.");
  if (add)
    facts.push({
      id: id(),
      kind: "skill",
      value: skills(add).length === 1 ? skills(add)[0] : add,
      label: "User confirmation",
      quote: add,
      document: message,
      start: 0,
      end: add.length,
      strength: negative(add) ? "contradicted" : "stated",
      uncertain: false,
    });
  return {
    ...p,
    facts,
    changes: [...p.changes, { message, at: now(), remove, add }],
    version: id(),
  };
}
export function experience(
  facts: Fact[],
  category: "employment" | "internship" = "employment",
) {
  const months = new Set<number>();
  for (const f of facts.filter(
    (f) => f.kind === category && f.strength !== "contradicted",
  )) {
    const m = f.quote.match(
      /([a-z]{3})[a-z]*\s+(20\d\d)\s*(?:to|[-–—])\s*([a-z]{3})[a-z]*\s+(20\d\d)/i,
    );
    if (!m) continue;
    const date = (x: string, y: string) => {
      const j = "jan feb mar apr may jun jul aug sep oct nov dec"
        .split(" ")
        .indexOf(x.toLowerCase());
      return j < 0 ? NaN : Number(y) * 12 + j;
    };
    const a = date(m[1], m[2]),
      b = date(m[3], m[4]);
    if (b <= new Date().getUTCFullYear() * 12 + new Date().getUTCMonth())
      for (let j = a; j <= b; j++) months.add(j);
  }
  return months.size || null;
}
export function summary(p: Profile) {
  return p.facts
    .filter(
      (f) =>
        f.strength !== "contradicted" &&
        ["role", "skill", "task", "degree", "project"].includes(f.kind),
    )
    .map(
      (f) =>
        f.kind +
        " " +
        redact(f.value).replace(/(?:university|college|institute)\b.*$/i, ""),
    )
    .join("\n")
    .slice(0, 4500);
}
