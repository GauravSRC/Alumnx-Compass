import { createClient } from "@supabase/supabase-js";
import { config, assertOk } from "../config";
export const bucket = "compass-private";
export function database(token?: string, admin = false) {
  const c = config();
  return createClient(
    c.NEXT_PUBLIC_SUPABASE_URL,
    admin ? c.SUPABASE_SECRET_KEY : c.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        headers: token ? { Authorization: "Bearer " + token } : {},
        fetch: (input, init) =>
          fetch(input, {
            ...init,
            cache: "no-store",
            signal: AbortSignal.timeout(9000),
          }),
      },
    },
  );
}
export const service = () => database(undefined, true);
export async function authenticate(req: Request) {
  const token = req.headers
    .get("authorization")
    ?.match(/^Bearer ([^ ]{10,8000})$/)?.[1];
  assertOk(token, "Sign in again.");
  const db = database(token);
  const {
    data: { user },
    error,
  } = await db.auth.getUser(token);
  assertOk(user && !error, "Session expired. Sign in again.");
  return {
    db,
    owner: user.id,
    operator:
      !user.is_anonymous &&
      !!config()
        .ADMIN_USER_IDS?.split(",")
        .map((x) => x.trim())
        .includes(user.id),
  };
}
