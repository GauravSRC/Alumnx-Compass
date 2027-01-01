import { config } from "./config";
export type Mode = "portfolio_demo" | "fixture_test" | "live";

// Stale deployment settings can never enable paid traffic by themselves.
export function mode(): Mode {
  if (process.env.APP_MODE === "fixture_test" && !process.env.VERCEL)
    return "fixture_test";
  if (
    process.env.APP_MODE === "live" &&
    process.env.COMPASS_ENABLE_LIVE === "true"
  ) {
    try {
      config();
      return "live";
    } catch {
      return "portfolio_demo";
    }
  }
  return "portfolio_demo";
}
export const revision = () =>
  process.env.COMPASS_REVISION ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.NEXT_PUBLIC_BUILD_SHA ||
  "local";
