# Alumnx Compass

**Trace a training answer to its source, then trace a job match to a line in your resume.** Compass runs both workflows in your browser with a fictional handbook and 14 illustrative jobs.

[Live demo](https://alumnx-compass.vercel.app/) · [Source](https://github.com/GauravSRC/Alumnx-Compass) · [Engineering case study](docs/PORTFOLIO_CASE_STUDY.md) · [Verified release](artifacts/public/portfolio.json)

![Desktop Compass home with the fictional resume action and three handbook questions](docs/media/desktop.jpg)

## Try in 60 seconds

1. Open [Compass](https://alumnx-compass.vercel.app/demo) without signing in. Ask **How much does Studio cost?** followed by **What about the other track?**
2. Ask **When does the next Studio cohort start?** Open **Sources & receipt** to see why Compass displays two conflicting dates.
3. Choose **New chat → Try the demo**. Review the fictional PDF, remove any questionable fact and choose **Find matches**.
4. Change **Work mode** to **Remote**. Open **Why this matched** to compare requirements with quoted resume lines. Save a listing or open **Insights** to see your local activity.

On phones, the menu opens navigation. No personal resume, API key or service account is required.

<p align="center">
  <img src="docs/media/mobile.jpg" width="21%" alt="Mobile home with the sample resume and handbook controls">
  <img src="docs/media/evidence.jpg" width="75%" alt="A job requirement linked to an exact PDF excerpt, including page and character offsets">
</p>

## What runs where

| Capability | Public portfolio demo | Optional self-hosted integration |
| --- | --- | --- |
| Answers | Deterministic retrieval and exact quotations from 18 fictional Atlas sections | Versioned source ingestion and validated Gemini responses |
| Documents | In-browser PDF worker and bounded DOCX XML extraction | Private uploads and server-side processing |
| Jobs | 14 fictional listings, requirements matrix, reranking and bookmarks | Authorized read-only Jobs MCP adapters |
| History | IndexedDB, optional evidence retention, temporary fallback | Supabase sessions and row-level security |
| Feedback and usage | Local counts, uncertain tone heuristic, 0 model tokens and $0 actual API usage | Provider usage ledger and server analytics |
| Availability | Anonymous and key-free | Requires credentials and separate validation |

**Unsupported** · Applying or posting jobs, OCR, hiring predictions and guaranteed placement. The public demo never uses Gemini, real job feeds or cloud history.

## Architecture

![Public Next.js interface and browser controller feeding retrieval, local parsing, ranking and IndexedDB, with an isolated optional server below](docs/ALUMNX_COMPASS_ARCHITECTURE.png)

[Architecture notes](docs/ARCHITECTURE.md) · [Vector diagram](docs/architecture.svg) · [PDF](docs/ALUMNX_COMPASS_ARCHITECTURE.pdf) · [Design decisions](docs/DECISIONS.md)

- **Citations.** [Section scoring](lib/demo/knowledge.ts) combines BM25 and heading boosts. Intent rules narrow the results to supported sections. Answers expose up to four verbatim excerpts. Partial answers, missing support and known disagreements have separate states.
- **Evidence.** [Document readers](lib/demo/documents.ts) extract PDF pages and Word paragraphs on demand. [Profile rules](lib/resumes/profile.ts) separate coursework, internships and employment. The review step lets the visitor correct the inputs.
- **Matching.** [The ranker](lib/matching/rank.ts) separates explicit conflicts from missing evidence. It weighs required and preferred skills separately, checks degree and experience constraints, and reports coverage and an uncertainty interval. Preference changes keep the same pool and show prior ranks.
- **Local ownership.** [Typed events](lib/demo/model.ts) drive conversations, feedback and charts. [IndexedDB transactions](lib/demo/storage.ts) filter sensitive fields before writing and protect against stale edits from another tab.

## Run locally

Use **Node.js 22** (`.nvmrc` pins 22.14.0) and npm 10. The application uses Next.js App Router, React, TypeScript, PDF.js, fflate and IndexedDB.

```sh
git clone https://github.com/GauravSRC/Alumnx-Compass.git
cd Alumnx-Compass
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The dev and build scripts generate the fictional documents and copy the local worker. No environment file is necessary. For production use `npm run build` followed by `npm run start`.

## Verification and scope

```sh
npx playwright install chromium
npm run verify:portfolio
```

| Check | Local evidence |
| --- | --- |
| [Unit](tests/unit) and [integration](tests/integration) | 29 passed |
| [Public production browser suite](tests/e2e/portfolio.spec.ts) | 15 passed, including four widths, document failure paths, consent and isolation |
| Development PDF regression | 1 passed |
| [Separate server fixture journeys](tests/e2e/journey.spec.ts) | 7 passed |
| Historical source benchmark | 57/70 exact cases and 60/61 expected passages retrieved with lexical search |
| Held fictional ranking benchmark | Mean nDCG@5 of 0.962 for evidence scoring and 0.570 for keyword overlap across six held profiles |

[Anonymous preview and production runs](artifacts/public/portfolio.json) each passed all 15 portfolio journeys on the recorded application revision.

The archived source benchmark requires the original private text exports. It measures a separate corpus from the public handbook. The small ranking benchmark uses synthetic profiles and authored labels. These measurements say nothing about real placement outcomes or provider quality.

[Evidence and limits](docs/EVALUATION.md) · [Test map](docs/REQUIREMENTS_TRACEABILITY.md) · [CI runs](https://github.com/GauravSRC/Alumnx-Compass/actions/workflows/check.yml) · [Current health and revision](https://alumnx-compass.vercel.app/api/health)

## Privacy

Chats and ratings stay in this browser profile when storage works. Resume files and full document text are discarded after extraction. Saving evidence, matches and bookmarks across reloads requires explicit permission. Local records are unencrypted, can be evicted and do not sync across devices. Avoid sensitive details in questions. Export or reset from **About & privacy**. [Read the limits and deletion policy](docs/SECURITY_AND_PRIVACY.md).

## Optional self-hosted live mode

For a separate authorized installation, use `cp .env.example .env.local` and follow the [operator guide](docs/SELF_HOSTING.md). Live operation requires both opt-in flags and valid Gemini, MCP and Supabase settings. The public release has no verified live provider access. `/demo` remains available.

## Background and attribution

An earlier Alumnx engineering brief inspired the workflow. This independent portfolio prototype has no official affiliation, sponsorship or endorsement. Every public listing, training price and date is illustrative.

[Source provenance and dependency notices](docs/REFERENCES.md) cover the original design material and libraries. Third-party materials retain their respective rights and licenses. No repository-wide license is granted here.

Built by [Gaurav Singh](https://gauravsrc.netlify.app/) · [GitHub](https://github.com/GauravSRC)
