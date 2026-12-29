import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import Ajv from "ajv";
import Ajv2020 from "ajv/dist/2020";
import formats from "ajv-formats";
import { assertOk, config, Problem } from "../config";
import { hash } from "../kb/sources";
import type { Run } from "../ai/gemini";
const allowed = ["search_jobs_by_keyword", "search_jobs_by_resume"] as const;
export type ToolName = (typeof allowed)[number];
export function allow(name: string): asserts name is ToolName {
  assertOk(
    allowed.some((x) => x === name),
    "Only read-only job searches are available.",
  );
}
export function args(tool: Tool, value: string) {
  allow(tool.name);
  const schema = tool.inputSchema;
  const fields = Object.entries(schema.properties || {}) as [
    string,
    { type?: string; description?: string },
  ][];
  const fail =
    "MCP_CONTRACT_UNSUPPORTED — inspect input fields " +
    fields
      .map(([key]) => (/^[a-z_]{1,30}$/i.test(key) ? key : "field"))
      .join(", ");
  const match =
    tool.name === allowed[1]
      ? /resume|curriculum vitae|\bcv\b|profile/i
      : /keyword|query|search|title/i;
  const strings = fields.filter(([, v]) => v.type === "string");
  const candidates = strings.filter(([k, v]) =>
    match.test(k + " " + v.description),
  );
  const key = (
    candidates.length === 1 ? candidates : strings.length === 1 ? strings : []
  )[0];
  assertOk(
    key && !/url|base64|file.path|uri/i.test(key[0] + " " + key[1].description),
    fail,
  );
  const payload = { [key[0]]: value };
  try {
    const validator = String(schema.$schema).includes("2020")
      ? new Ajv2020({ strict: false })
      : new Ajv({ strict: false });
    formats(validator);
    assertOk(validator.validate(schema, payload), fail);
  } catch {
    throw new Problem(fail);
  }
  return payload;
}
export async function dispatch(
  name: string,
  value: string,
  tools: Tool[],
  send: (t: ToolName, p: Record<string, string>) => Promise<unknown>,
) {
  allow(name);
  const tool = tools.find((t) => t.name === name);
  assertOk(tool, "MCP_CONTRACT_UNSUPPORTED — required search missing");
  return send(name, args(tool, value));
}
export async function portal(
  run: Run,
  requests: { name: string; value: string }[],
) {
  requests.forEach((t) => allow(t.name));
  assertOk(
    requests.filter((r) => r.name === allowed[0]).length <= 2 &&
      requests.filter((r) => r.name === allowed[1]).length <= 1,
    "Search budget exceeded.",
  );
  const url = new URL(config().ALUMNX_MCP_URL);
  let status = 0,
    transport = "streamable",
    size = 0;
  const make = () => new Client({ name: "compass", version: "1.0.0" });
  let client = make();
  const safeFetch: typeof fetch = async (input, options) => {
    const target = new URL(input instanceof Request ? input.url : input);
    assertOk(target.origin === url.origin, "Untrusted MCP endpoint.");
    const response = await fetch(input, {
      ...options,
      redirect: "error",
      signal: AbortSignal.any([
        AbortSignal.timeout(run.remaining(15000)),
        ...(options?.signal ? [options.signal] : []),
      ]),
    });
    status = response.status;
    if (!response.body) return response;
    const stream = response.body.pipeThrough(
      new TransformStream({
        transform(chunk, ctrl) {
          size += chunk.byteLength;
          if (size > 2000000)
            ctrl.error(new Problem("Portal response too large."));
          else ctrl.enqueue(chunk);
        },
      }),
    );
    return new Response(stream, { headers: response.headers, status });
  };
  const opts = () => ({ timeout: run.remaining(15000) });
  try {
    const tools = await run.step("mcp_discovery", async () => {
      try {
        await client.connect(
          new StreamableHTTPClientTransport(url, {
            fetch: safeFetch,
            requestInit: { redirect: "error" },
          }),
          opts(),
        );
      } catch (e) {
        if (![404, 405].includes(status)) throw e;
        await client.close();
        client = make();
        transport = "legacy-sse";
        await client.connect(
          new SSEClientTransport(url, {
            fetch: safeFetch,
            eventSourceInit: { fetch: safeFetch },
            requestInit: { redirect: "error" },
          }),
          opts(),
        );
      }
      const list = (await client.listTools({}, opts())).tools.filter((t) =>
        allowed.some((a) => a === t.name),
      );
      assertOk(
        list.length === 2 && new Set(list.map((x) => x.name)).size === 2,
        "Both MCP search tools are required.",
      );
      return list;
    });
    const contract = tools.map((t) => ({
      name: t.name,
      fingerprint: hash(JSON.stringify(t.inputSchema)),
      fields: Object.keys(t.inputSchema.properties || {}).map((k) =>
        /^[a-z_]{1,30}$/i.test(k) ? k : "field",
      ),
    }));
    const results = [];
    for (const { name, value } of requests) {
      const data = await run.step(
        name === allowed[1] ? "mcp_resume_search" : "mcp_keyword_search",
        () =>
          dispatch(name, value, tools, async (n, p) => {
            const response = await client.callTool(
              { name: n, arguments: p },
              undefined,
              opts(),
            );
            assertOk(
              !response.isError,
              "Portal rejected the search. Check access and input.",
            );
            const body = response.structuredContent ?? response.content;
            assertOk(
              !JSON.stringify(body).includes(url.href) &&
                !url.pathname
                  .split("/")
                  .some(
                    (x) => x.length >= 12 && JSON.stringify(body).includes(x),
                  ),
              "Portal echoed a private endpoint.",
            );
            return body;
          }),
      );
      results.push({ name, data });
    }
    return { contract, transport, results };
  } catch (e) {
    if (e instanceof Problem) throw e;
    throw new Problem(
      [401, 403].includes(status)
        ? "Portal authentication failed. Replace ALUMNX_MCP_URL."
        : "Portal connection failed or timed out. Check access and retry.",
    );
  } finally {
    await client.close().catch(() => {});
  }
}
