import { cookies } from "next/headers";
import {
  mkdir,
  readFile,
  readdir,
  rename,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import { z } from "zod";
import { authenticate, bucket, service } from "./auth";
import { assertOk, fixture, id, now, Problem } from "../config";
import { fresh, type Action, type Chat } from "../agent/state";
import { Run } from "../ai/gemini";
import type { Usage } from "../ai/usage";
const root = "artifacts/private/guests/";
export async function session(req: Request) {
  if (!fixture()) return { ...(await authenticate(req)), local: false };
  const jar = await cookies();
  const old = z.uuid().safeParse(jar.get("compass-guest")?.value);
  const owner = old.success ? old.data : id();
  if (!old.success)
    jar.set("compass-guest", owner, {
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      maxAge: 604800,
    });
  await mkdir(root + owner, { recursive: true });
  return { owner, operator: false, db: null, local: true };
}
export type Session = Awaited<ReturnType<typeof session>>;
async function read(path: string) {
  try {
    return JSON.parse(await readFile(path, "utf8")) as Chat;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return;
    throw e;
  }
}
export async function chats(
  s: Session,
  c?: string,
  operator = false,
  ledger = false,
) {
  if (c) assertOk(z.uuid().safeParse(c).success, "Invalid conversation.");
  if (operator) assertOk(s.operator, "Operator access required.");
  if (!s.db) {
    const dir = root + s.owner + "/";
    const files = c
      ? [c + ".json"]
      : (await readdir(dir)).filter((f) => f.endsWith(".json"));
    return (await Promise.all(files.map((f) => read(dir + f))))
      .filter((x): x is Chat => !!x)
      .sort((a, b) => b.updated.localeCompare(a.updated));
  }
  let query = (operator ? service() : s.db)
    .from("conversations")
    .select(ledger ? "body,usage_events(event)" : "body")
    .order("updated_at", { ascending: false })
    .limit(operator ? 500 : 100);
  if (!operator) query = query.eq("owner_user_id", s.owner);
  if (c) query = query.eq("id", c);
  const { data, error } = await query;
  assertOk(!error && data, "History unavailable. Check database setup.");
  return data.map((row) => {
    const { body, usage_events } = row as unknown as {
      body: Chat;
      usage_events?: { event: Usage }[];
    };
    if (!ledger || !usage_events) return body;
    // Include billed attempts even if a function died before writing its conversation projection.
    const attempts = Map.groupBy(
      usage_events.map((e) => e.event),
      (e) => e.run,
    );
    for (const t of body.turns) {
      if (attempts.has(t.key)) {
        t.usage = attempts.get(t.key)!;
        attempts.delete(t.key);
      }
    }
    for (const [key, events] of attempts) {
      const first = events[0];
      if (Date.parse(first.at) > Date.now() - 115000) continue;
      body.turns.push({
        key,
        id: first.message,
        user: "Interrupted request",
        text: "No response persisted",
        error: true,
        kind: "chat",
        at: first.at,
        category: "Other",
        steps: events.map((e) => ({ name: e.stage, ms: e.ms, error: true })),
        usage: events,
      });
    }
    return body;
  });
}
export async function upload(s: Session, object: string) {
  assertOk(s.db, "Storage requires a guest session.");
  const storage = s.db.storage.from(bucket),
    path = s.owner + "/" + object;
  const { data, error } = await storage.download(path);
  try {
    assertOk(data && !error, "Private upload not found.");
    return {
      name: object,
      mime: data.type,
      bytes: Buffer.from(await data.arrayBuffer()),
    };
  } finally {
    const result = await storage.remove([path]);
    assertOk(
      !result.error && result.data?.length,
      "Could not confirm raw file removal. Retry cleanup.",
    );
  }
}
export async function cleanup(s: Session, all = false) {
  if (!s.db) return;
  const storage = s.db.storage.from(bucket);
  const { data, error } = await storage.list(s.owner, { limit: 1000 });
  assertOk(!error && data, "Storage cleanup unavailable.");
  const stale = data.filter(
    (f) => all || Date.parse(f.created_at || "") < Date.now() - 3600000,
  );
  if (stale.length) {
    const res = await storage.remove(stale.map((f) => s.owner + "/" + f.name));
    assertOk(
      !res.error && res.data?.length === stale.length,
      "Check outstanding uploads.",
    );
  }
}
export async function operate(
  s: Session,
  a: Action,
  perform: (chat: Chat, run: Run) => Promise<void>,
) {
  const path = root + s.owner + "/" + a.conversation + ".json",
    lock = path + ".lock";
  const ids = { u: s.owner, c: a.conversation, k: a.key };
  const initial = fresh(a.conversation);
  const admin = s.db ? service() : null;
  const calls =
    a.kind === "chat" ? 4 : ["upload", "search"].includes(a.kind) ? 2 : 0;
  if (admin) {
    const { data, error } = await admin.rpc("begin_compass", {
      ...ids,
      initial_body: initial,
      n: calls,
    });
    if (error?.message.includes("quota"))
      throw new Problem("Hourly budget reached. Try later.");
    if (data === "complete" || data === "deleted" || data === "error") return;
    assertOk(
      data === "acquired",
      data === "busy" || data === "running"
        ? "Another request is active. Wait and retry."
        : "Request unavailable or expired. Start a new request.",
    );
  } else {
    const previous = await stat(lock).catch(() => null);
    if (previous && previous.mtimeMs < Date.now() - 115000)
      await unlink(lock).catch(() => {});
    await writeFile(lock, a.key, { flag: "wx" }).catch(() => {
      throw new Problem("Another request is active. Wait and retry.");
    });
  }
  async function record(event: Usage) {
    if (!admin) return;
    const { error } = await admin.from("usage_events").upsert({
      run: a.key,
      conversation: a.conversation,
      owner_user_id: s.owner,
      stage: event.stage,
      attempt: event.attempt,
      event,
    });
    assertOk(!error, "Usage ledger unavailable.");
  }
  const run = new Run(a.key, a.conversation, id(), record, async (stage) => {
    if (admin) {
      const { data } = await admin
        .from("agent_runs")
        .update({ stage })
        .eq("owner_user_id", s.owner)
        .eq("conversation", a.conversation)
        .eq("id", a.key)
        .eq("state", "running")
        .select("id");
      assertOk(data?.length, "Request lease expired.");
    }
  });
  let outcome = "error",
    body: Chat | null = null;
  try {
    const chat = (await chats(s, a.conversation))[0] || initial;
    if (chat.done.includes(a.key)) return;
    assertOk(
      chat.turns.length < 80 ||
        ["save", "feedback", "delete", "forget"].includes(a.kind),
      "Conversation full. Start another chat.",
    );
    await perform(chat, run);
    run.remaining(1000);
    chat.done = [...chat.done.slice(-399), a.key];
    chat.updated = now();
    assertOk(
      JSON.stringify(chat).length < 1800000 || a.kind === "delete",
      "Conversation size reached. Start a new chat.",
    );
    body = chat;
    outcome =
      a.kind === "delete"
        ? "deleted"
        : chat.turns.at(-1)?.key === a.key && chat.turns.at(-1)?.error
          ? "error"
          : "complete";
  } finally {
    if (admin) {
      const { data } = await admin.rpc("finish_compass", {
        ...ids,
        body_value: body,
        step_log: run.steps,
        outcome,
      });
      assertOk(
        data,
        "Could not finalize the request. Check history before retrying.",
      );
    } else {
      try {
        if (body && outcome === "deleted") {
          if (await read(path)) await unlink(path);
        } else if (body) {
          await writeFile(path + ".tmp", JSON.stringify(body));
          await rename(path + ".tmp", path);
        }
      } finally {
        await unlink(lock);
      }
    }
  }
}
