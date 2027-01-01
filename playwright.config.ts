import { defineConfig } from "@playwright/test";
const integration = process.env.npm_lifecycle_event === "test:fixture";
const dev = process.env.npm_lifecycle_event === "test:dev";
const port = dev ? 3193 : integration ? 3192 : 3191;
const baseURL = process.env.CHECK_URL || "http://localhost:" + port;
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: integration ? "journey.spec.ts" : "portfolio.spec.ts",
  workers: 1,
  retries: 0,
  timeout: process.env.CHECK_URL ? 180000 : 80000,
  expect: { timeout: process.env.CHECK_URL ? 40000 : 18000 },
  use: { baseURL, trace: "off", screenshot: "off", reducedMotion: "reduce" },
  webServer: process.env.CHECK_URL
    ? undefined
    : {
        command: "npm run " + (dev ? "dev" : "start") + " -- --port " + port,
        url: baseURL,
        reuseExistingServer: false,
        env: {
          APP_MODE: dev
            ? "portfolio_demo"
            : integration
              ? "fixture_test"
              : "live",
          VERCEL: dev || integration ? "" : "1",
          APP_BASE_URL: baseURL,
          GEMINI_API_KEY: "",
          COMPASS_ENABLE_LIVE: "false",
        },
        timeout: 90000,
      },
});
