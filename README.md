# Alumnx Compass

Gaurav Singh’s individual AI FDE Talent Hunt submission. A chat-first guide to Alumnx programs and career paths. See where an answer came from, check why a job matched, correct resume evidence and change preferences over the same results.

**[Production URL](https://alumnx-compass.vercel.app) · [Architecture PDF](docs/ALUMNX_COMPASS_ARCHITECTURE.pdf) · [Setup](docs/MANUAL_ACTIONS.md) · [Evaluation](docs/EVALUATION.md) · [Status](PROJECT_STATUS.json)**

The public deployment currently shows setup status. Gemini, private Alumnx MCP access and hosted Supabase are pending owner configuration. The production build was tested locally with fictional jobs, guest sessions and real PDF and DOCX files. No fixture data is silently substituted on Vercel.

## Run locally

Use Node 22.14.0 and npm 10.9.2 from the repository root. In a fresh clone, copy the example with the cross-platform command below. The exclusive copy protects existing settings. Skip it when .env.local already exists.

```sh
node -e "const fs=require('node:fs');fs.copyFileSync('.env.example','.env.local',fs.constants.COPYFILE_EXCL)"
npm ci
npm run fixtures
npm run dev
```

Visit [localhost:3000](http://localhost:3000). Click **Compare programs**, open the receipt, then ask “When are the Talent Hunt results announced?” Attach `artifacts/private/Fictional.pdf` or `Fictional.docx`. Review the highlighted facts, choose **Find matches**, then select **Remote** and inspect the new order. Rate a response and open **Insights**. Settings lets you erase a resume or conversation. Guests need this browser's session to reopen history.

## How it works

![Architecture](docs/ALUMNX_COMPASS_ARCHITECTURE.png)

A Next.js Node handler verifies the session, acquires a run lease and routes typed actions. Supabase holds private versioned KB sections, conversation aggregates and an attempt ledger. Gemini selects cited passages and labels professional text. The guide governs challenge logistics. Disagreements are visible. A read-only MCP client validates actual argument schemas and retrieves jobs. Rule-based scoring weighs requirement evidence and separates unknowns from direct conflicts. Personal analytics keep human ratings separate from the model's view of conversational tone.

## Checks

Stop the dev server before testing the production build.

```sh
npm run doctor
npm run lint
npm run typecheck
npm test
npm run build
npm exec -- playwright install chromium
npm run test:e2e
npm run kb:sync -- --local
npm run eval:offline
```

The local suite passed 14 contracts and 7 browser journeys. The strict deterministic KB comparison passed 57/70 cases for both methods. Lexical retrieval included the designated passage in 60/61 positive or partial cases. Six held fictional families produced nDCG@5 of 0.962 for the matcher versus 0.570 for overlap. These are synthetic checks with shared scenario structure. Gemini quality, true Jobs relevance, hosted isolation, real cost and live latency are unmeasured. See the [revision-specific report](artifacts/public/offline.json).

## Deploy and operate

Follow [Manual actions](docs/MANUAL_ACTIONS.md) to apply [setup.sql](supabase/setup.sql), enable guests, fill settings, register sources and run the live probes. Use `npm run start` after a production build. Vercel needs the live settings at build time. The hosted release gate stays blocked without successful deployed verification.

Use only fictional resumes or your own. The local mode stores ignored data on disk. Live mode uses private direct upload and sends relevant professional data to providers. Review [privacy and retention](docs/SECURITY_AND_PRIVACY.md) before testing. Scans, legacy DOC, cross-encoder ranking and hiring predictions are unsupported. A novel MCP schema may require adaptation.

[Decisions](docs/DECISIONS.md) · [Contract](docs/MCP_CONTRACT.md) · [Traceability](docs/REQUIREMENTS_TRACEABILITY.md) · [References and attribution](docs/REFERENCES.md) · [Timed demo](docs/DEMO_SCRIPT.md) · [Submission copy](docs/SUBMISSION_TEXT.md) · [Optional Kaggle](notebooks/README.md)
