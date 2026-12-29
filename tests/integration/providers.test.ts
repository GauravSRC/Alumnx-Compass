import { afterEach, test, vi, expect } from "vitest";
import { Run } from "../../lib/ai/gemini";
import { totals, type Usage } from "../../lib/ai/usage";
import { portal } from "../../lib/mcp/client";
import { z } from "zod";
function env() {
  for (const [k, v] of Object.entries({
    APP_BASE_URL: "http://localhost:3000",
    APP_MODE: "live",
    GEMINI_MODEL: "gemini-3.1-flash-lite",
    GEMINI_API_KEY: "test-only-placeholder",
    ALUMNX_MCP_URL: "https://mock.example.org/connect",
    MCP_TRUSTED_HOST: "mock.example.org",
    NEXT_PUBLIC_SUPABASE_URL: "https://db.example.org",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "mock-publishable",
    SUPABASE_SECRET_KEY: "mock-private",
  }))
    vi.stubEnv(k, v);
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
test.each([401, 403])(
  "MCP %i stops immediately and redacts transport errors",
  async (code) => {
    env();
    const fetcher = vi.fn(
      async () => new Response("private body", { status: code }),
    );
    vi.stubGlobal("fetch", fetcher);
    const r = new Run("r", "c", "m", async () => {});
    await expect(
      portal(r, [{ name: "search_jobs_by_keyword", value: "Python" }]),
    ).rejects.toThrow(
      /^Portal authentication failed\. Replace ALUMNX_MCP_URL\.$/,
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
  },
);
test("official MCP SDK exchanges JSON-RPC, filters discovery and uses discovered parameter names", async () => {
  env();
  const requests: string[] = [];
  vi.stubGlobal("fetch", async (_input: unknown, init: RequestInit) => {
    if (init.method !== "POST") return new Response(null, { status: 405 });
    const { id, method, params } = JSON.parse(String(init.body));
    if (!id && id !== 0) return new Response(null, { status: 202 });
    let result;
    if (method === "initialize")
      result = {
        protocolVersion: params.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: "test", version: "1" },
      };
    else if (method === "tools/list")
      result = {
        tools: [
          "post_job",
          "search_jobs_by_keyword",
          "search_jobs_by_resume",
        ].map((name) => ({
          name,
          inputSchema: {
            type: "object",
            properties: { phrase: { type: "string" } },
            required: ["phrase"],
          },
        })),
      };
    else {
      requests.push(params.name);
      expect(params.arguments).toEqual({ phrase: "Test" });
      result = { content: [{ type: "text", text: "No jobs" }] };
    }
    return Response.json({ id, jsonrpc: "2.0", result });
  });
  const names = ["search_jobs_by_resume", "search_jobs_by_keyword"];
  const r = await portal(
    new Run("r", "c", "m", async () => {}),
    names.map((name) => ({ name, value: "Test" })),
  );
  expect(r.results).toHaveLength(2);
  expect(r.contract).toHaveLength(2);
  expect(requests).toEqual(names);
});
test("Google SDK repair attempts each have a reconciled usage record", async () => {
  env();
  const usage = new Map<number, Usage>();
  const r = new Run("r", "c", "m", async (e) => {
    usage.set(e.attempt, structuredClone(e));
  });
  let calls = 0;
  vi.stubGlobal("fetch", async () =>
    Response.json({
      candidates: [
        {
          content: {
            role: "model",
            parts: [{ text: ++calls === 1 ? "{}" : '{"ok":true}' }],
          },
        },
      ],
      usageMetadata: {
        promptTokenCount: 10,
        candidatesTokenCount: 2,
        totalTokenCount: 12,
      },
    }),
  );
  expect(
    await r.ask("probe", "Return ok.", {}, z.object({ ok: z.boolean() })),
  ).toEqual({ ok: true });
  expect(calls).toBe(2);
  expect([...usage.values()].map((v) => v.status)).toEqual(["invalid", "ok"]);
  expect(totals([...usage.values()])).toEqual({
    attempts: 2,
    tokens: 24,
    nanoUSD: 11000,
    unknown: 0,
  });
});
