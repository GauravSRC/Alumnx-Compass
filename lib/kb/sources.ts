import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import policy from "../../config/source-policy.json";
import guide from "../../data/guide.json";
import { assertOk, now } from "../config";
import { service } from "../db/auth";
export const hash = (text: string | Buffer) =>
  createHash("sha256").update(text).digest("hex");
export type Namespace = "primary" | "about" | "guide";
export type Section = {
  id: string;
  ns: Namespace;
  heading: string;
  text: string;
  url: string;
};
const url = (ns: Namespace) =>
  ns === "guide"
    ? policy.guide.url
    : "https://docs.google.com/document/d/" + policy.documents[ns] + "/edit";
function section(ns: Namespace, heading: string, text: string): Section {
  return {
    id: ns + "-" + hash(heading + "\n" + text).slice(0, 14),
    ns,
    heading,
    text,
    url: url(ns),
  };
}
const heading =
  /^(?:[1-6](?:\.\d+|\.)\s+\D|Week \d$|The two plans$|An honest note|How the week works|Contact$|What we do$|Curriculum,|Prizes$|How to participate$|Deliverables$|What is included$|Key ingredients$|What it demonstrates$|What you will be able|Who it is for$|His role in|Not sure where|What we believe$|Background$|Why we exist$|Our belief$)/;
export function split(ns: Namespace, raw: string) {
  let title = "Overview",
    sub = "",
    lines: string[] = [];
  const sections: Section[] = [];
  function flush() {
    if (lines.length)
      sections.push(
        section(ns, [title, sub].filter(Boolean).join(" / "), lines.join("\n")),
      );
    lines = [];
  }
  for (const line of raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)) {
    if (heading.test(line) && line.length < 105) {
      flush();
      if (/^[1-6]/.test(line)) {
        title = line;
        sub = "";
      } else sub = line;
    } else if (
      lines.join("\n").length > 1450 &&
      !/plans|programs and curriculum/i.test(sub || title)
    )
      flush();
    lines.push(line);
  }
  flush();
  return sections;
}
export function snapshot(primary: string, about = "", fixture = false) {
  if (!fixture)
    for (const raw of [primary, ...(about ? [about] : [])]) {
      assertOk(
        raw.length > 9000 &&
          raw.length < 180000 &&
          !/<html|<!doctype|accounts.google.com\/ServiceLogin/i.test(raw) &&
          [
            "alumnx ai labs",
            "accelerator",
            "mentorship",
            "vijender",
            "talent hunt",
          ].every((s) => raw.toLowerCase().includes(s)),
        "Source identity failed. Export the company and program overview.",
      );
    }
  const rows = [
    ...split("primary", primary),
    ...split("about", about),
    ...guide.map(([h, t]) => section("guide", h, t)),
  ];
  const sections = [...new Map(rows.map((r) => [r.id, r])).values()];
  assertOk(
    sections.length <= 800 && sections.length > 10,
    "Check document headings.",
  );
  const h = hash(
    JSON.stringify([sections, policy, hash(primary), hash(about)]),
  );
  const meta = {
    parser: "overview-v1",
    policy,
    fixture,
    retrieved_at: now(),
    effective: null,
    sources: [
      {
        ns: "primary",
        title: "Company and Program Overview",
        url: url("primary"),
        hash: hash(primary),
      },
      ...(about
        ? [
            {
              ns: "about",
              title: "About",
              url: url("about"),
              hash: hash(about),
            },
          ]
        : []),
      {
        ns: "guide",
        title: policy.guide.file,
        url: url("guide"),
        hash: policy.guide.sha256,
      },
    ],
    original: { primary, about },
  };
  return { hash: h, meta, sections };
}
export async function download(ns: "primary" | "about") {
  const res = await fetch(url(ns).replace("/edit", "/export?format=txt"), {
    signal: AbortSignal.timeout(30000),
  });
  assertOk(
    res.ok && res.headers.get("content-type")?.includes("text/plain"),
    "Export unavailable. Use kb:sync -- --file PATH.",
  );
  return res.text();
}
export async function register(s: ReturnType<typeof snapshot>) {
  assertOk(!s.meta.fixture, "Cannot import fixtures.");
  const { error } = await service().rpc("register_sources", {
    h: s.hash,
    meta: s.meta,
    sections: s.sections,
  });
  assertOk(!error, "Source activation failed. Check migration and key.");
}
let cached: { hash: string; sections: Section[] } | undefined;
export async function active(fixture = false) {
  if (fixture)
    return snapshot(await readFile("data/fixtures/kb.txt", "utf8"), "", true);
  const db = service();
  const { data } = await db
    .from("source_versions")
    .select("hash")
    .eq("active", true)
    .single();
  assertOk(data?.hash, "No active KB. Run npm run kb:sync.");
  if (cached?.hash === data.hash && cached) return cached;
  const res = await db
    .from("source_sections")
    .select("section")
    .eq("hash", data.hash)
    .order("id");
  assertOk(res.data?.length, "Cannot load registered sections.");
  return (cached = {
    hash: data.hash,
    sections: res.data.map((r) => r.section as Section),
  });
}
