import { z } from "zod";
import { assertOk, now } from "../config";
import { unsafe } from "../kb/answer";
import { hash } from "../kb/sources";
const schema = z.object({
  title: z.string().trim().min(1).max(180),
  company: z.string().max(180),
  description: z.string().max(12000),
  location: z.string().max(140),
  mode: z.string().max(90),
  posted: z.string().max(90),
  expires: z.string().max(90),
  link: z.string().optional(),
});
export type Job = z.infer<typeof schema> & {
  key: string;
  tool: string;
  position: number;
  fetched: string;
};
export function safeURL(raw: string) {
  if (!/^https?:\/\/[^\s<>"\\]+$/i.test(raw)) return;
  try {
    const u = new URL(raw);
    if (
      u.username ||
      u.password ||
      /^(?:localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|\[)/i.test(
        u.hostname,
      ) ||
      /\/mcp(?:\/|\?|$)/i.test(u.pathname)
    )
      return;
    return raw;
  } catch {
    return;
  }
}
function unpack(data: unknown, depth = 0): Record<string, unknown>[] {
  assertOk(depth < 7, "Unsupported portal nesting.");
  if (Array.isArray(data))
    return data.slice(0, 80).flatMap((x) => unpack(x, depth + 1));
  if (typeof data === "string") {
    const text = data.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
    if (/^(?:no (?:matching )?(?:results|jobs)|0 jobs)/i.test(text)) return [];
    if (/^[{[]/.test(text)) {
      try {
        return unpack(JSON.parse(text), depth + 1);
      } catch {
        /* try labeled text */
      }
    }
    assertOk(!unsafe.test(text), "Untrusted job text blocked.");
    const rows = text
      .split(/\n(?=(?:\d+[.)]\s*)?(?:job )?title:)/i)
      .map((block) =>
        Object.fromEntries(
          [
            ...block.matchAll(
              /^(?:\d+[.)]\s*)?(?:job )?(title|company|description|location|link|url|mode):\s*(.+)$/gim,
            ),
          ].map((m) => [m[1].toLowerCase(), m[2].trim()]),
        ),
      )
      .filter((r) => r.title);
    assertOk(
      rows.length,
      "MCP_CONTRACT_UNSUPPORTED — expected job records or labeled text.",
    );
    return rows;
  }
  assertOk(data && typeof data === "object", "Invalid job result.");
  const r = data as Record<string, unknown>;
  if (r.type === "text") return unpack(r.text, depth + 1);
  if (r.title || r.job_title || r.jobTitle) return [r];
  for (const key of ["jobs", "results", "data", "items", "matches", "content"])
    if (r[key] != null) return unpack(r[key], depth + 1);
  return [r];
}
export function normalizeJobs(results: { name: string; data: unknown }[]) {
  const unique = new Map<string, Job>();
  let position = 0,
    duplicates = 0,
    invalid = 0;
  for (const result of results)
    for (const raw of unpack(result.data)) {
      position++;
      const r = Object.fromEntries(
        Object.entries(raw).map(([k, v]) => [
          k.toLowerCase().replace(/_/g, ""),
          v,
        ]),
      );
      const get = (...keys: string[]) => {
        for (const k of keys) {
          const v = r[k];
          if (typeof v === "string" || typeof v === "number") return String(v);
        }
        return "";
      };
      const desc = [
        get("description", "jobdescription", "summary"),
        get("requirements"),
        get("experience"),
        get("employmenttype"),
        Array.isArray(r.skills)
          ? r.skills.filter((x) => typeof x === "string").join(", ")
          : get("skills"),
      ]
        .filter(Boolean)
        .join("\n");
      const parsed = schema.safeParse({
        title: get("title", "jobtitle", "role", "position"),
        company: get("company", "companyname", "employer"),
        location: get("location", "joblocation", "city"),
        mode: get("mode", "workmode", "workplace"),
        description: desc,
        posted: get("posted", "postedat", "createdat"),
        expires: get("expires", "expirydate", "deadline"),
        link: safeURL(
          get("url", "link", "joburl", "joblink", "applyurl", "applylink"),
        ),
      });
      if (!parsed.success || unsafe.test(JSON.stringify(parsed.data))) {
        invalid++;
        continue;
      }
      const j = parsed.data,
        key = hash(
          get("id", "jobid") ||
            j.link ||
            [j.title, j.company, j.location, j.description]
              .join("|")
              .toLowerCase(),
        ).slice(0, 24);
      if (unique.has(key)) {
        duplicates++;
        continue;
      }
      unique.set(key, {
        ...j,
        key,
        tool: result.name,
        position,
        fetched: now(),
      });
    }
  assertOk(
    !position || unique.size,
    "No readable, safe listings in the portal response.",
  );
  return { jobs: [...unique.values()], duplicates, invalid };
}
