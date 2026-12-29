import { z } from "zod";
export class Problem extends Error {}
export function assertOk(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Problem(message);
}
const schema = z.object({
  APP_MODE: z.literal("live"),
  APP_BASE_URL: z.url(),
  GEMINI_MODEL: z.string().regex(/^gemini-[a-z0-9.-]+$/),
  GEMINI_API_KEY: z.string().min(8),
  ALUMNX_MCP_URL: z.url(),
  MCP_TRUSTED_HOST: z.hostname().default("api.alumnx.com"),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(8),
  SUPABASE_SECRET_KEY: z.string().min(8),
  ADMIN_USER_IDS: z.string().optional(),
});
export function config() {
  const e = process.env;
  const result = schema.safeParse({
    ...e,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || e.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SECRET_KEY: e.SUPABASE_SECRET_KEY || e.SUPABASE_SERVICE_ROLE_KEY,
    MCP_TRUSTED_HOST: e.MCP_TRUSTED_HOST || undefined,
  });
  if (!result.success)
    throw new Problem(
      "Missing or invalid settings — " +
        result.error.issues.map((i) => i.path.join(".")).join(", "),
    );
  const c = result.data,
    u = new URL(c.ALUMNX_MCP_URL),
    base = new URL(c.APP_BASE_URL);
  assertOk(
    u.protocol === "https:" &&
      u.host === c.MCP_TRUSTED_HOST &&
      !u.username &&
      !u.password &&
      !u.hash,
    "Check MCP host and HTTPS",
  );
  assertOk(
    base.origin === c.APP_BASE_URL &&
      (base.protocol === "https:" || base.hostname === "localhost"),
    "Check APP_BASE_URL",
  );
  assertOk(
    c.NEXT_PUBLIC_SUPABASE_URL.startsWith("https://") &&
      c.SUPABASE_SECRET_KEY !== c.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    "Check Supabase keys",
  );
  return c;
}
export const fixture = () =>
  process.env.APP_MODE === "fixture" && !process.env.VERCEL;
export function publicError(e: unknown) {
  return e instanceof Problem
    ? e.message
    : "The request could not finish. Please retry or check service setup.";
}
export function origin(r: Request) {
  const expected =
    process.env.APP_BASE_URL || (fixture() ? "http://localhost:3000" : "");
  assertOk(
    expected && r.headers.get("origin") === expected,
    "Check the configured app origin.",
  );
}
export const now = () => new Date().toISOString();
export const id = () => crypto.randomUUID();
