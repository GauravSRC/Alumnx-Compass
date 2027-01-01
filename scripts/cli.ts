import { loadEnvConfig } from "@next/env";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import { assertOk, config, now, publicError, Problem } from "../lib/config";
import { mode } from "../lib/mode";
import pricing from "../config/pricing.json";
import ranking from "../config/ranking.json";
import { evaluate } from "./eval";
import { fixtures } from "./fixtures";
import { doctor, mcp, models, opt, rls, sync } from "./live";
import { active } from "../lib/kb/sources";
loadEnvConfig(process.cwd(), false, {
  info: () => {},
  error: () => {
    throw Error("Environment loading failed.");
  },
});
const task = process.argv[2];
const dir = "artifacts/private/";
mkdirSync(dir, { recursive: true });
const git = (...argv: string[]) =>
  execFileSync("git", argv, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
const sha = git("rev-parse", "HEAD");
const dirty = !!git("status", "--porcelain");
const file = dir + task.replaceAll(":", "-") + ".json";
const live =
  [
    "jobs:freeze",
    "test:rls",
    "doctor:live",
    "setup:live",
    "models:list",
    "mcp:inspect",
    "eval:live",
    "verify:live-deployed",
    "verify:live",
  ].includes(task) ||
  (task === "kb:sync" && !process.argv.includes("--local"));
const manifest = {
  tested_code_sha: sha,
  dirty_worktree: dirty,
  started_at: now(),
  pricing: pricing.version,
  ranking: ranking.version,
  model:
    live && /^gemini-[a-z0-9.-]+$/.test(process.env.GEMINI_MODEL || "")
      ? process.env.GEMINI_MODEL
      : null,
  mode: live
    ? "live"
    : task.startsWith("verify:")
      ? "portfolio_demo"
      : "offline",
  task,
};
const checks: Record<string, unknown> = {};
function save(status: string, details: unknown) {
  const receipt = { ...manifest, finished_at: now(), status, checks, details };
  writeFileSync(file, JSON.stringify(receipt, null, 2) + "\n");
}
function run(name: string, env: Record<string, string> = {}) {
  const npm = process.env.npm_execpath;
  assertOk(npm, "Use npm run to start this script.");
  const child = spawnSync(process.execPath, [npm, "run", name], {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
  checks[name] = child.status === 0 ? "passed" : "failed";
  assertOk(child.status === 0, name + " failed.");
}
function scan() {
  const sensitive = [
    "GEMINI_API_KEY",
    "ALUMNX_MCP_URL",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
  ]
    .map((k) => process.env[k])
    .filter((v): v is string => !!v && v.length > 10);
  const list = git("ls-files").split("\n");
  function walk(d: string) {
    if (existsSync(d))
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(m?js|css|html)$/.test(p)) list.push(p);
      }
  }
  walk(".next/static");
  walk("public/local");
  for (const name of list) {
    assertOk(
      !/^\.env(?!\.example)|^artifacts\/private|\.docx?$|\.(?:pem|key|har|sqlite|db|token)$|(?<!ARCHITECTURE)\.pdf$/i.test(
        name,
      ),
      "Private file staged.",
    );
    const content = readFileSync(name, "utf8");
    assertOk(
      !sensitive.some((v) => content.includes(v)) &&
        !/AIza[\w-]{30,}|sb_secret_[\w-]{12,}|https:\/\/api\.alumnx\.com\/mcp\/[^\s]{6,}|-----BEGIN (RSA )?PRIVATE KEY-----/.test(
          content,
        ),
      "Secret scan failed. Inspect staged files and browser bundle.",
    );
  }
  assertOk(
    !Object.keys(process.env).some((k) =>
      /^NEXT_PUBLIC_.*(GEMINI|MCP|SERVICE_ROLE|SECRET)/.test(k),
    ),
    "Unsafe public environment name.",
  );
  return {
    files: list.length,
    node: process.version,
    commits: Number(git("rev-list", "--count", "HEAD")),
  };
}
async function main(): Promise<unknown> {
  switch (task) {
    case "jobs:freeze":
      return (await import("./judge")).freeze();
    case "jobs:judge":
      return (await import("./judge")).review(opt("pool"));
    case "fixtures":
      await fixtures();
      return { files: ["Fictional.pdf", "Fictional.docx"] };
    case "diagram:render":
      return (await import("./diagram")).render();
    case "doctor": {
      const local = scan();

      return {
        ...local,
        mode: mode(),
        live: "Use doctor:live for real probes",
      };
    }
    case "test:rls":
      return rls();
    case "models:list":
      return { models: await models() };
    case "mcp:inspect":
      return mcp();
    case "kb:sync":
      return sync(!live);
    case "doctor:live":
      return doctor();
    case "setup:live": {
      config();
      checks.kb = await sync();
      const portal = await mcp();
      checks.portal = portal;
      return doctor(portal);
    }
    case "eval:offline":
    case "eval:live": {
      const result = await evaluate(live, (v) => save("running", v));
      console.log(
        JSON.stringify(
          {
            kb: result.knowledge?.map((k) => [k.method, k.summary]),
            jobs: result.jobs.summary,
          },
          null,
          2,
        ),
      );
      if (live)
        assertOk(
          result.knowledge?.every(
            (k) =>
              k.summary.failures === 0 &&
              k.summary.critical === 0 &&
              (k.summary.answerCoverage || 0) > 0.5 &&
              k.usage.unknown === 0,
          ),
          "Review failed evaluations and coverage.",
        );
      return result;
    }
    case "verify:portfolio": {
      const env = {
        VERCEL: "1",
        APP_MODE: "live",
        COMPASS_ENABLE_LIVE: "false",
        CHECK_URL: "",
        GEMINI_API_KEY: "",
        ALUMNX_MCP_URL: "",
        SUPABASE_SECRET_KEY: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
        NEXT_PUBLIC_SUPABASE_URL: "",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      };
      checks.source = scan();
      for (const step of [
        "format:check",
        "lint",
        "typecheck",
        "test",
        "build",
        "test:e2e",
        "test:fixture",
        "test:dev",
        "eval:offline",
      ])
        run(step, env);
      return { bundle: scan() };
    }
    case "verify:deployed": {
      const raw = opt("base-url");
      assertOk(
        raw && /^https:\/\/[a-z0-9.-]+$/i.test(raw),
        "Pass --base-url with an HTTPS origin.",
      );
      const preview = process.argv.includes("--preview");
      assertOk(!dirty, "Commit the tested files first.");
      if (!preview)
        assertOk(
          git("ls-remote", "origin", "refs/heads/main").startsWith(sha),
          "Origin does not match HEAD.",
        );
      for (let i = 0; i < 2; i++) {
        const res = await fetch(raw + "/api/health", {
          redirect: "manual",
          signal: AbortSignal.timeout(30000),
          cache: "no-store",
        });
        assertOk(
          res.ok &&
            res.headers.get("content-type")?.includes("application/json"),
          "Public health unavailable.",
        );
        const info = await res.json();
        assertOk(
          info.ready === true &&
            info.sha === sha &&
            info.mode === "portfolio_demo" &&
            info.demoData === true &&
            info.externalProviders === false &&
            info.storage === "browser",
          "Demo mode or deployment revision mismatch.",
        );
        checks.health = info;
      }
      run("test:e2e", { CHECK_URL: raw });
      return { origin: raw, preview };
    }
    case "verify:live-deployed": {
      const raw = opt("base-url");
      assertOk(
        raw && /^https:\/\/[a-z0-9.-]+$/i.test(raw),
        "Pass --base-url https://YOUR-APP.vercel.app without a trailing slash.",
      );
      const health = async () => {
        const res = await fetch(raw + "/api/health", {
          redirect: "manual",
          signal: AbortSignal.timeout(30000),
          cache: "no-store",
        });
        assertOk(
          res.headers.get("content-type")?.includes("application/json"),
          "Public health check failed. Check deployment protection and URL.",
        );
        return res.json();
      };
      const info = await health();
      const warm = await health();
      assertOk(
        info.mode === warm.mode &&
          info.sha === warm.sha &&
          info.hash === warm.hash,
        "Inconsistent deployment or KB version across probes.",
      );
      checks.consecutiveHealthReads = 2;
      checks.health = { mode: info.mode, sha: info.sha, hash: info.hash };
      assertOk(
        info.sha === sha &&
          git("ls-remote", "origin", "refs/heads/main").startsWith(sha),
        "Deployment SHA, origin/main and local HEAD must match.",
      );
      assertOk(
        info.ready && info.mode === "live",
        "Deployment needs live environment settings. Set them and redeploy.",
      );
      assertOk(info.hash === (await active()).hash, "Wrong Supabase KB hash.");
      run("test:fixture", { CHECK_URL: raw });
      return { origin: raw, kbHash: info.hash };
    }
    case "verify:live": {
      checks.scan = scan();
      for (const step of [
        "lint",
        "typecheck",
        "test",
        "build",
        "test:e2e",
        "eval:offline",
      ])
        run(step, {
          APP_MODE: "fixture_test",
          APP_BASE_URL: "http://localhost:3000",
          CHECK_URL: "",
        });
      checks.bundle = scan();
      assertOk(!dirty, "Commit changes before release.");
      assertOk(mode() === "live", "Check live opt-in and provider settings.");
      config();
      run("doctor:live");
      run("eval:live");
      const deployed = dir + "verify-live-deployed.json";
      const receipt = existsSync(deployed)
        ? JSON.parse(readFileSync(deployed, "utf8"))
        : null;
      assertOk(
        receipt?.tested_code_sha === sha &&
          receipt.status === "passed" &&
          !receipt.dirty_worktree,
        "Run verify:live-deployed on the final revision.",
      );
      return {
        automated: true,
        manual: "Review semantic labels and exposed links before release.",
      };
    }
    case "handoff": {
      const commits = scan();
      return {
        ...commits,
        remoteMatches: git("ls-remote", "origin", "refs/heads/main").startsWith(
          sha,
        ),
        REPO_REF: sha,
        reports: readdirSync(dir)
          .filter(
            (s) =>
              /^(eval-|verify-|doctor|setup-live)/.test(s) &&
              s.endsWith(".json"),
          )
          .map((name) => {
            const v = JSON.parse(readFileSync(dir + name, "utf8"));
            return { name, status: v.status, revision: v.tested_code_sha };
          }),
      };
    }
    default:
      throw new Problem("Unknown command.");
  }
}
main()
  .then((value) => {
    save("passed", value);
    console.log(task, "passed", file);
    if (!task.startsWith("eval:")) console.log(JSON.stringify(value, null, 2));
  })
  .catch((e) => {
    const message = publicError(e);
    save("blocked", { message });
    console.error(task, "blocked —", message, "See", file);
    process.exitCode = 1;
  });
