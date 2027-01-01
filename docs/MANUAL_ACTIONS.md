> **Historical archive** · This document records the former challenge workflow. Its deadlines, configuration steps, commands and release instructions are obsolete. Use the [portfolio README](../README.md) for the current product.

# From this checkout to submission

## Account and submission sequence

1. Create a GitHub repository named alumnx-compass, clone it and open Codex there. **Already done** for [GauravSRC/Alumnx-Compass](https://github.com/GauravSRC/Alumnx-Compass). Keep the existing main branch.
2. Submit [the prepared architecture](ALUMNX_COMPASS_ARCHITECTURE.pdf) by **2 January 2027 IST** at the [architecture form](https://forms.gle/6LDgVJLk9NKWiH869) to request organizer Gemini credits. A permitted existing key can be used while waiting. Personally verify that two full-time months onsite in Hyderabad are possible.
3. Open [Alumnx Jobs](https://alumnx.com/jobs), sign in with Google, choose **Connect through MCP**, copy the entire personal URL and paste it only into local and deployment environment settings.
4. Create or select an authorized Supabase project. Use Free if available. [Supabase pricing](https://supabase.com/pricing) lists two active Free projects and a pause after one week of inactivity. Account slots could not be checked here. Keep other projects intact. In SQL Editor run [supabase/setup.sql](../supabase/setup.sql) once. It creates the schema, policies and private bucket. Alternatively, for an authenticated linked CLI, use `npx supabase db push` with the migration directory on a fresh project. On later upgrades apply only new timestamped migrations in order after a backup and a dry run. Avoid mixing a manual bootstrap with an unrecorded initial CLI migration. Never reset an existing project.
5. In Authentication enable anonymous sign-ins. Set permitted redirect origins for `http://localhost:3000` and `https://alumnx-compass.vercel.app`. Check Storage → compass-private is private and limited to 5 MiB. Email linking uses the Supabase email provider. A permanent operator can be created separately. Set its verified Auth UUID in ADMIN_USER_IDS. Leave it empty for personal analytics. Keep passwords out of Git.
6. Copy .env.example to .env.local only on a new machine. This workspace already has an ignored .env.local in fixture mode. Preserve unrelated CLI-managed lines. Fill the table below. Never send credentials to chat.
7. Run `npm ci`, `npm run models:list`, `npm run setup:live` and the checks below. Confirm GitHub has the intended revision using `git push -u origin main`, `git rev-parse HEAD` and `git ls-remote origin refs/heads/main`. Never force-push. The current implementation was pushed by Codex.
8. Normally import the populated GitHub repository into Vercel, choose Next.js, Node 22.x and npm ci, add Production variables and deploy. **This project already exists** under [gauravsrcs-projects/alumnx-compass](https://vercel.com/gauravsrcs-projects/alumnx-compass/settings/environment-variables). Use that project. Its Hobby plan is intended for personal, non-commercial use. Verify eligibility and usage for this individual entry against [Vercel pricing](https://vercel.com/pricing) and [Hobby limits](https://vercel.com/docs/plans/hobby), including 4 active CPU hours per billing cycle. No upgrade was requested. Automatic Git deployments require authorizing the [Vercel GitHub app](https://github.com/apps/vercel) for this repo. The direct CLI path works without it.
9. In Production confirm APP_BASE_URL is `https://alumnx-compass.vercel.app`, update permitted Auth URLs if needed, and redeploy. The mode, model ID and base URL were added to Production. Add the five missing values below. If the model selected by the doctor differs, update it too. Use the Git-connected deployment for the verified commit or the exact CLI command below. A dashboard redeploy of a CLI upload can lose revision metadata, so verify /api/health.
10. Run `npm run verify:deployed -- --base-url https://alumnx-compass.vercel.app` with the local live settings for the same Supabase project. Inspect `artifacts/private/verify-deployed.json`. A setup page, SHA mismatch, wrong source hash, inaccessible URL or failed browser journey blocks release. Run the release check and the manual review below.
11. Record the [2:30 walkthrough](DEMO_SCRIPT.md) on the verified deployment. Hide credentials, private contacts, the MCP endpoint and unrelated tabs. Test the video link from a signed-out browser.
12. Submit the public repository URL, deployed URL and viewable video via the [deliverables form](https://forms.gle/qhPwLFgRcu87NuwNA) by **3 January 2027, 23:59:59 IST**. [Prepared copy](SUBMISSION_TEXT.md) is available. The owner handles both submissions and recording.

## Exact settings

| Variable | Local | Vercel Production |
|---|---|---|
| APP_MODE | live for actual checks, fixture for isolated demos | live, already set |
| APP_BASE_URL | http://localhost:3000 | https://alumnx-compass.vercel.app, already set |
| GEMINI_MODEL | gemini-3.1-flash-lite after checking access | same candidate already set, confirm availability |
| GEMINI_API_KEY | authorized Google AI Studio or organizer key | add separately |
| ALUMNX_MCP_URL | entire private URL | add separately |
| NEXT_PUBLIC_SUPABASE_URL | Supabase project URL | add separately |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | project publishable key | add separately |
| SUPABASE_SECRET_KEY | server secret | add separately |
| ADMIN_USER_IDS | optional comma-separated permanent user UUIDs | optional |
| MCP_TRUSTED_HOST | api.alumnx.com by default | override only if the organizer provides a different trusted host |

Legacy Supabase aliases NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are supported. Only the two explicitly public values belong in the client. No extra OAuth app is needed. Production changes to public values require a new build.

## Setup and checks

```sh
npm ci
npm run doctor
npm run models:list
npm run setup:live
npm run fixtures
npm run lint
npm run typecheck
npm test
npm exec -- playwright install chromium
npm run build
npm run start
```

The live setup order is remote source activation, schema discovery with both fictional searches, then model, price, usage, Auth, private Storage and RLS checks. It creates and removes two temporary guests. It does not reset user data. The receipt is `artifacts/private/setup-live.json`. Individual probes are `npm run kb:sync`, `npm run mcp:inspect`, `npm run test:rls` and `npm run doctor:live`. Unavailable supported models require a verified catalog price before passing. A new portal input modality can need a code update. See [MCP contract](MCP_CONTRACT.md).

If public export fails, use File → Download on the [primary document](https://docs.google.com/document/d/12lz4L7rbOod86ouZ_ir5pd_uwySbnuw6uUKwNaZcd84/edit) and [About](https://docs.google.com/document/d/1XV5_rqBboCG7tc4SBrIL7GI1VSVTtpEV2TO4MlVrtyk/edit). Prefer plain text. Save outside Git. Replace paths as needed.

```sh
npm run setup:live -- --file "C:/Users/HP/Downloads/primary.txt" --about "C:/Users/HP/Downloads/about.txt"
npm run kb:sync -- --file "C:/Users/HP/Downloads/primary.txt"
```

The second command is for later reimports. Supported extensions are txt, md, docx and pdf. The Operator screen accepts plain text for a primary-only refresh after initial setup. If About is unavailable its absence is recorded in the sync receipt. Changes to the source hash require a fresh review of the frozen labels.

In a second terminal run the production browser journeys against the live local server. PowerShell commands follow. In a Unix shell, prefix `npm run test:e2e` with `CHECK_URL=http://localhost:3000` instead.

```powershell
$env:CHECK_URL = "http://localhost:3000"
npm run test:e2e
Remove-Item Env:CHECK_URL
```

Stop the server. For a CLI deploy, run from this clean, linked repository after confirming local and remote main match. Only use the specified project. The deployment excludes ignored local settings and private artifacts.

```powershell
$revision = git rev-parse HEAD
npx --yes vercel@69.10.0 deploy --prod --yes --env "COMPASS_REVISION=$revision" --scope gauravsrcs-projects
npm run verify:deployed -- --base-url https://alumnx-compass.vercel.app
npm run verify:release
npm run handoff
```

The release command rebuilds, runs fixture and live checks and includes `npm run eval:live`. It can generate up to 280 evaluation attempts plus readiness and journey calls. Check quota, model price and billing first. A fixture-only run can use `npm run eval:offline` with the local KB exports. Keep generated private reports out of Git. Review answer relevance, exact links, source disagreement, human and AI denominators, totals and unknown costs. The release script cannot certify semantic correctness. The [optional notebook](../notebooks/README.md) is independent of release.
