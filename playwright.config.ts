import { defineConfig } from "@playwright/test";
import * as nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const baseURL = process.env.CHECK_URL || "http://localhost:3000";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  retries: 0,
  timeout: process.env.CHECK_URL ? 360000 : 55000,
  expect: { timeout: process.env.CHECK_URL ? 120000 : 12000 },
  use: { baseURL, trace: "off", screenshot: "off", reducedMotion: "reduce" },
  webServer: process.env.CHECK_URL
    ? undefined
    : {
        command: "npm run start",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        env: { APP_MODE: "fixture", APP_BASE_URL: baseURL },
        timeout: 90000,
      },
});
