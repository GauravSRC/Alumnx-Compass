import { mode } from "@/lib/mode";
import { z } from "zod";
import { action, index } from "@/lib/agent/state";
import { origin, assertOk, publicError, Problem } from "@/lib/config";
import { chats, operate, session, cleanup } from "@/lib/db/store";
import { turn, type FileBody } from "@/lib/agent/turn";
import { insights } from "@/lib/analytics";
import { maxBytes } from "@/lib/resumes/parse";
import { register, snapshot } from "@/lib/kb/sources";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
function fail(e: unknown) {
  return Response.json(
    { error: e instanceof z.ZodError ? "Invalid input." : publicError(e) },
    { status: e instanceof Problem ? 400 : 422 },
  );
}
export async function GET(req: Request) {
  if (mode() === "portfolio_demo")
    return Response.json(
      { error: "Server integrations disabled." },
      { status: 404 },
    );
  try {
    const s = await session(req);
    const p = new URL(req.url).searchParams;
    const c = p.has("id") ? z.uuid().parse(p.get("id")) : undefined;
    if (p.has("run") && s.db) {
      const key = z.uuid().parse(p.get("run"));
      const { data } = await s.db
        .from("agent_runs")
        .select("state,stage,expires")
        .eq("id", key)
        .eq("owner_user_id", s.owner)
        .maybeSingle();
      return Response.json({
        stage:
          data &&
          Date.parse(data.expires) > Date.now() &&
          data.state === "running"
            ? data.stage
            : null,
      });
    }
    if (p.has("insights")) {
      const date = z.union([z.literal(""), z.iso.date()]);
      const operator = p.get("operator") === "1";
      const from = date.parse(p.get("from") || ""),
        to = date.parse(p.get("to") || "");
      assertOk(!to || from <= to, "Check your date range.");
      return Response.json(
        insights(await chats(s, c, operator, true), from, to, operator),
      );
    }
    if (!c && req.headers.get("sec-fetch-site") === "same-origin")
      await cleanup(s);
    const all = await chats(s, c);
    if (c) assertOk(all.length, "Conversation unavailable.");
    return Response.json({
      operator: s.operator,
      history: all.map(index),
      chat: all[0] || null,
    });
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: Request) {
  if (mode() === "portfolio_demo")
    return Response.json(
      { error: "Server integrations disabled." },
      { status: 404 },
    );
  try {
    origin(req);
    const s = await session(req);
    const length = Number(req.headers.get("content-length"));
    let input: unknown, file: FileBody | undefined;
    if (
      s.local &&
      req.headers.get("content-type")?.startsWith("multipart/form-data")
    ) {
      assertOk(length > 0 && length <= maxBytes + 6000, "Upload up to 5 MB.");
      const form = await req.formData();
      input = JSON.parse(String(form.get("action")));
      const f = form.get("file");
      assertOk(f instanceof File, "Choose a document.");
      file = {
        name: f.name,
        mime: f.type,
        bytes: Buffer.from(await f.arrayBuffer()),
      };
    } else {
      assertOk(
        req.headers.get("content-type")?.startsWith("application/json") &&
          length > 0 &&
          length <= (s.operator ? 180000 : 16000),
        "Use a smaller request.",
      );
      const raw = await req.text();
      assertOk(
        raw.length <= (s.operator ? 180000 : 16000),
        "Request too long.",
      );
      input = JSON.parse(raw);
    }
    if (
      s.operator &&
      typeof input === "object" &&
      input &&
      "importSource" in input
    ) {
      const { importSource } = z
        .object({ importSource: z.string().min(9000).max(150000) })
        .parse(input);
      const source = snapshot(importSource);
      await register(source);
      return Response.json({ hash: source.hash });
    }
    const a = action.parse(input);
    await operate(s, a, (chat, run) => turn(s, a, chat, run, file));
    const all = await chats(s);
    return Response.json({
      history: all.map(index),
      chat: all.find((c) => c.id === a.conversation) || null,
    });
  } catch (e) {
    return fail(e);
  }
}
