import { GoogleGenAI } from "@google/genai";
import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { config, assertOk, id, Problem } from "../lib/config";
import { database, service, bucket } from "../lib/db/auth";
import { active, download, snapshot, register } from "../lib/kb/sources";
import { types, parse } from "../lib/resumes/parse";
import { portal } from "../lib/mcp/client";
import { normalizeJobs } from "../lib/mcp/jobs";
import { Run } from "../lib/ai/gemini";
import { answer } from "../lib/kb/answer";
import { lines, makePDF } from "./fixtures";
import { fresh } from "../lib/agent/state";
import type { Usage } from "../lib/ai/usage";
import pricing from "../config/pricing.json";
export const opt = (name: string) => {
  const i = process.argv.indexOf("--" + name);
  return i < 0 ? undefined : process.argv[i + 1];
};
async function local(file: string) {
  if (/\.(md|txt)$/i.test(file)) return readFile(file, "utf8");
  const parsed = await parse(
    await readFile(file),
    file,
    file.endsWith(".pdf") ? types.pdf : types.docx,
    true,
  );
  return parsed.parts.map((p) => p.text).join("\n");
}
export async function sync(localOnly = false) {
  const primary = opt("file")
    ? await local(opt("file")!)
    : await download("primary");
  const about = opt("about")
    ? await local(opt("about")!)
    : await download("about").catch(() => "");
  const kb = snapshot(primary, about);
  if (localOnly) {
    await writeFile("artifacts/private/primary.txt", primary);
    await writeFile("artifacts/private/about.txt", about);
  } else {
    await register(kb);
    assertOk(
      (await active()).hash === kb.hash,
      "Source activation hash mismatch.",
    );
  }
  return {
    hash: kb.hash,
    sections: kb.sections.length,
    about: !!about,
    remote: !localOnly,
  };
}
export async function models() {
  assertOk(process.env.GEMINI_API_KEY, "Set GEMINI_API_KEY.");
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { timeout: 15000 },
  });
  const pager = await ai.models.list({ config: { pageSize: 100 } });
  const ids: string[] = [];
  for await (const model of pager) {
    if (
      model.name &&
      model.supportedActions?.some((a) => /generateContent/i.test(a))
    )
      ids.push(model.name.replace("models/", ""));
    if (ids.length >= 100) break;
  }
  return ids;
}
export async function mcp() {
  const run = new Run(id(), id(), id(), async () => {});
  const result = await portal(run, [
    { name: "search_jobs_by_keyword", value: "AI Engineer" },
    { name: "search_jobs_by_resume", value: lines.join("\n") },
  ]);
  const counts = result.results.map((r) => {
    const list = normalizeJobs([r]);
    return {
      tool: r.name,
      jobs: list.jobs.length,
      links: list.jobs.filter((j) => j.link).length,
    };
  });
  const report = {
    sdk: "1.32.3",
    contract: result.contract,
    transport: result.transport,
    counts,
  };
  await writeFile(
    "artifacts/private/mcp-contract.json",
    JSON.stringify(report, null, 2),
  );
  assertOk(
    counts.every((c) => c.jobs > 0 && c.links > 0),
    "Both portal tools must return a readable listing and link. Inspect the private contract.",
  );
  return report;
}
export async function rls() {
  const admin = service(),
    a = database(),
    b = database(),
    created: string[] = [];
  const c = id(),
    k = id(),
    path = id() + ".pdf";
  let key = "";
  try {
    for (const db of [a, b]) {
      const { data, error } = await db.auth.signInAnonymously();
      assertOk(
        data.user && !error,
        "Enable anonymous sign-in and check Auth limits.",
      );
      created.push(data.user.id);
    }
    const u = created[0];
    key = u + "/" + path;
    const root = fresh(c);
    assertOk(
      (
        await admin.rpc("begin_compass", {
          u,
          c,
          k,
          n: 1,
          initial_body: {
            ...root,
            profile: { fictional: true },
            search: { fictional: true },
          },
        })
      ).data === "acquired",
      "Check schema or run leases.",
    );
    const fake = {
      run: k,
      conversation: c,
      owner_user_id: u,
      stage: "rls_test",
      attempt: 1,
      event: { total: 0 },
    };
    assertOk(
      !(await admin.from("usage_events").insert(fake)).error,
      "Test event failed.",
    );
    for (const table of ["conversations", "agent_runs", "usage_events"]) {
      const column = table === "conversations" ? "id" : "conversation";
      const own = await a.from(table).select("*").eq(column, c);
      const other = await b.from(table).select("*").eq(column, c);
      assertOk(
        own.data?.length === 1 && other.data?.length === 0,
        "Cross-owner read or missing grant.",
      );
      const patch =
        table === "conversations"
          ? { body: { assistant: "fake", tone: "fake" } }
          : table === "usage_events"
            ? { event: { total: 1 } }
            : { state: "complete" };
      assertOk(
        !!(await a.from(table).update(patch).eq(column, c)).error,
        "Direct update allowed.",
      );
    }
    assertOk(
      !!(await b.rpc("begin_compass", { u, c, k, n: 1, initial_body: {} }))
        .error,
      "Unsafe RPC grants.",
    );
    assertOk(
      !(
        await a.storage
          .from(bucket)
          .upload(key, await makePDF(), { contentType: types.pdf })
      ).error,
      "Private upload failed.",
    );
    assertOk(
      !!(await a.storage.from(bucket).download(key)).data &&
        !!(await b.storage.from(bucket).download(key)).error,
      "Storage policy failure.",
    );
    return { owners: 2, passed: true };
  } finally {
    const errors = [];
    if (key) {
      const clean = await a.storage.from(bucket).remove([key]);
      if (clean.error) errors.push("storage");
    }
    for (const uid of created)
      if ((await admin.auth.admin.deleteUser(uid)).error) errors.push("guest");
    assertOk(
      !errors.length,
      "Test cleanup incomplete. Check temporary guests and storage.",
    );
  }
}
export async function doctor(inspected?: Awaited<ReturnType<typeof mcp>>) {
  const c = config(),
    ids = await models();
  assertOk(
    ids.includes(c.GEMINI_MODEL),
    "Change GEMINI_MODEL to a supported generateContent ID. Available: " +
      ids.join(", "),
  );
  assertOk(
    Object.hasOwn(pricing.rates, c.GEMINI_MODEL),
    "No verified rate. Select an available priced GEMINI_MODEL.",
  );
  const admin = service();
  assertOk(
    (await admin.rpc("compass_ready")).data === true,
    "Apply supabase/setup.sql and check policies.",
  );
  const bucketInfo = await admin.storage.getBucket(bucket);
  assertOk(bucketInfo.data && !bucketInfo.data.public, "Check private bucket.");
  const kb = await active();
  const events: Usage[] = [];
  const run = new Run(id(), id(), id(), async (e) => {
    const idx = events.findIndex(
      (x) => x.stage === e.stage && x.attempt === e.attempt,
    );
    if (idx < 0) events.push(e);
    await writeFile(
      "artifacts/private/doctor-usage.json",
      JSON.stringify(events),
    );
  });
  const probe = await run.ask(
    "probe",
    "Return ok true.",
    {},
    z.object({ ok: z.boolean() }),
  );
  assertOk(probe.ok, "Structured response failed.");
  const result = await answer(
    run,
    kb,
    "Compare Standard and Placement Support fees.",
    [],
    false,
  );
  assertOk(
    result.claims.length &&
      result.text.includes("20,060") &&
      result.text.includes("25,000"),
    "Verify fees in the active KB and cited answer.",
  );
  if (events.some((e) => !e.complete || e.nanoUSD === null))
    throw new Problem("Usage or verified cost is missing.");
  return {
    model: c.GEMINI_MODEL,
    kbHash: kb.hash,
    attempts: events.length,
    sourceCount: result.claims.length,
    mcp: inspected || (await mcp()),
    rls: await rls(),
  };
}
