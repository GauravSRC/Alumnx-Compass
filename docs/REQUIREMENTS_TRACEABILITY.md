# Acceptance map

[Verified fixture CI](https://github.com/GauravSRC/Alumnx-Compass/actions/runs/52588752974) covers the measured application revision. [Status](../PROJECT_STATUS.json) separates hosted work. A test path names the verification method, not a live pass.

| Guide pages and requirement | Implementation | Evidence or remaining check |
|---|---|---|
| 1–2, 8–9 · deadlines, eligibility and submissions | data/guide.json, docs/SUBMISSION_TEXT.md | Owner submits both forms and video |
| 3 · supplied primary KB, organization, programs, cohorts | lib/kb/sources.ts, scripts/live.ts | Official exports and source hash in docs/EVALUATION.md, hosted activation pending |
| 3 · answer known facts and abstain | lib/kb/answer.ts | data/evaluation/knowledge.json, artifacts/public/offline.json |
| 3 · continuity, memory and history | lib/agent, lib/db/store.ts | tests/e2e/journey.spec.ts, hosted reload pending |
| 3 · usage by query, conversation and stage | lib/ai, components/Details.tsx | tests/integration/providers.test.ts, real usage pending |
| 4–5 · chat, PDF and Word | components/Compass.tsx, lib/resumes | tests/e2e/journey.spec.ts covers generated PDF and DOCX |
| 4–5, 10–12 · backend MCP discovery, two tools and exact links | lib/mcp | tests/integration/providers.test.ts, npm run mcp:inspect pending |
| 5 · added ranking logic | lib/matching/rank.ts | fictional families in scripts/eval.ts, npm run jobs:freeze and jobs:judge pending |
| 5–7 · categories, feedback, conversation sentiment and costs | lib/analytics.ts, lib/agent/turn.ts | tests/unit/contracts.test.ts and browser feedback revisions |
| 6 · explicit Happy, Neutral, Not happy | lib/agent/state.ts, components/Details.tsx | tests/e2e/journey.spec.ts |
| 7 · mobile chat experience | app/styles.css | reduced motion, 360, 390, 768 and 1366 browser tests |
| 8 · architecture, approach and explanation | docs/architecture.svg, docs/DECISIONS.md | rendered PDF and PNG, docs/DEMO_SCRIPT.md |
| 8, 10–12 · keys, resume safety, search only | supabase/setup.sql, lib/config.ts, lib/mcp/client.ts | npm run doctor, tests/integration/db.test.ts, npm run test:rls pending |
| 8–9 · public repo and deployed URL | .github/workflows/check.yml, app/api/health | setup deployment only until npm run verify:deployed passes |

## Check commands
| Journey | Code | Verification |
|---|---|---|
| Cited chat and memory | app, lib/agent, lib/kb, supabase | test:e2e, eval:offline |
| Resume to explained job | lib/resumes, lib/mcp, lib/matching | test, test:e2e, doctor:live |
| Usage and distinct feedback | lib/ai, lib/analytics | test, test:e2e |
| Access and deployment | lib/db, supabase, scripts | test:rls, verify:deployed |
