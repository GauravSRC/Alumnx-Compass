import { test, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { id } from "../../lib/config";
test("fresh setup twice, two JWT owners, bounded leases, deduplicated usage and database erasure", async () => {
  const db = await PGlite.create();
  const u = id(),
    v = id(),
    c = id(),
    k = id(),
    l = id();
  const sql = readFileSync("supabase/setup.sql", "utf8");
  expect(sql).toBe(
    readFileSync("supabase/migrations/202612290001_compass.sql", "utf8"),
  );
  await db.exec(
    "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;create table auth.users(id uuid primary key);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;grant usage on schema storage,auth to authenticated;grant all on storage.objects to authenticated;create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid')::uuid $$;insert into auth.users values ('" +
      u +
      "'),('" +
      v +
      "');",
  );
  await db.exec(sql);
  await db.exec(sql);
  async function scalar(stmt: string) {
    return Object.values(
      (await db.query<Record<string, unknown>>("select " + stmt)).rows[0],
    )[0];
  }
  const start = (user: string, key: string) =>
    scalar("begin_compass('" + user + "','" + c + "','" + key + "','{}',4)");
  expect(await scalar("compass_ready()")).toBe(true);
  expect(await start(u, k)).toBe("acquired");
  expect(await start(v, l)).toBe("denied");
  expect(await start(u, l)).toBe("busy");
  await db.exec(
    "insert into usage_events values ('" +
      k +
      "','" +
      c +
      "','" +
      u +
      "','kb',1,'{\"total\":100}');update agent_runs set expires=now()-interval '2 seconds'",
  );
  expect(await start(u, l)).toBe("acquired");
  expect(await scalar("state from agent_runs where id='" + k + "'")).toBe(
    "expired",
  );
  expect(
    await scalar(
      "finish_compass('" +
        u +
        "','" +
        c +
        "','" +
        l +
        "','{\"profile\":{},\"search\":{}}','[]','complete')",
    ),
  ).toBe(true);
  expect(await start(u, l)).toBe("complete");
  expect(await scalar("tokens from rate_counters where scope='app'")).toBe(100);
  await db.exec(
    "set role authenticated;set app.uid='" +
      u +
      "';insert into storage.objects values ('compass-private','" +
      u +
      "/" +
      id() +
      ".pdf')",
  );
  expect(await scalar("count(*)::int from conversations")).toBe(1);
  await db.exec("set app.uid='" + v + "'");
  for (const table of [
    "conversations",
    "usage_events",
    "agent_runs",
    "storage.objects",
  ])
    expect(await scalar("count(*)::int from " + table)).toBe(0);
  for (const table of ["conversations", "usage_events", "agent_runs"])
    await expect(
      db.exec("insert into " + table + " default values"),
    ).rejects.toThrow(/permission/);
  await expect(start(v, id())).rejects.toThrow(/permission/);
  await expect(
    db.exec(
      "insert into storage.objects values ('compass-private','" +
        u +
        "/" +
        id() +
        ".pdf')",
    ),
  ).rejects.toThrow();
  await db.exec("reset role");
  const del = id();
  expect(await start(u, del)).toBe("acquired");
  expect(
    await scalar(
      "finish_compass('" +
        u +
        "','" +
        c +
        "','" +
        del +
        "',null,'[]','deleted')",
    ),
  ).toBe(true);
  expect(await scalar("count(*)::int from usage_events")).toBe(0);
  expect(await scalar("count(*)::int from conversations")).toBe(0);
  await db.close();
}, 60000);
