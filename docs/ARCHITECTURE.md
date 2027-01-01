# Architecture

![The browser owns public retrieval, evidence review, ranking and storage. An opt-in server has a separate path to providers.](ALUMNX_COMPASS_ARCHITECTURE.png)

[Vector](architecture.svg) · [Single-page PDF](ALUMNX_COMPASS_ARCHITECTURE.pdf) · [Implementation decisions](DECISIONS.md) · [Privacy](SECURITY_AND_PRIVACY.md)

## Request boundary

| Request | Public installation | Separately configured instance |
| --- | --- | --- |
| `/` | Browser application | Redirect to `/live` for validated configuration or local tests |
| `/demo` | Static entry for the same application | Always the browser application |
| `/live` | Self-hosting diagnostic and link back | Integration client |
| `/api/compass` | 404 before sessions or input parsing | Server workflow with authorization |
| `/api/health` | Demo capabilities, source edition and SHA | Active source availability and mode. Provider verification is separate |
| `/api/health?demo` | Demo capabilities | Demo capabilities |

The [server switch](../lib/mode.ts) recognizes three modes. Missing, invalid or stale settings select `portfolio_demo`. The two live flags and validated configuration are required together. Local `fixture_test` is rejected when Vercel is present. The default page never mounts the integration client. The Vercel function holds no visitor state.

## One public interaction

1. [Portfolio](../components/demo/Portfolio.tsx) restores a versioned IndexedDB record or starts a temporary session. Question text goes to the local controller. The browser requests static code and a worker on demand. Only the sample button fetches a document from the site.
2. [Retrieval](../lib/demo/knowledge.ts) scopes a short follow-up using the last track, ranks the 18 sample sections and restricts results to supported intents. Answers retain source IDs, headings, excerpts and relevance. Missing support, incomplete combinations, ambiguous references and two known date conflicts have explicit outputs.
3. [Document readers](../lib/demo/documents.ts) return a profile of short evidence spans. PDF.js extracts text items in a worker. WordprocessingML text is read from the bounded DOCX archive. [Profile rules](../lib/resumes/profile.ts) label skills, roles, education and dated work. The visitor reviews, removes or supplies evidence before ranking.
4. [The ranker](../lib/matching/rank.ts) joins criteria to evidence and groups results by compatibility and coverage. A preference event keeps the pool fixed and remembers the prior order. The receipt shows what changed. Each listing has a drill-down to the source sentence and document location.
5. [The reducer](../lib/demo/model.ts) consumes events carrying their own identifiers, timestamps and reviewed facts. Replaying a sequence against the same edition yields the same state. Ratings and aggregate counts share that state. No event log containing deleted records is kept.
6. [Storage](../lib/demo/storage.ts) projects permitted fields into one atomic record per origin and browser profile. Version 2 migrates conversation history from version 1 without carrying profiles across. Writes check the last committed snapshot within the transaction. A stale tab cannot write back previously deleted evidence. A quota error leaves changes in memory and warns the user. Reset clears the store.

## Opt-in server path

The [integration guide](SELF_HOSTING.md) describes a different trust boundary. A verified Supabase session scopes requests, database leases and spending reservations. The server retrieves versioned source material, validates model output and allows only the [two read-only MCP searches](MCP_CONTRACT.md). The live parser uses server PDF.js and Mammoth. This path shares evidence types and deterministic scoring with the browser. The demo does not import provider SDKs to perform those operations.

The [local regression suite](../tests/e2e/journey.spec.ts) exercises the separate server workflow with controlled inputs and ignored files under `artifacts/private/guests`. It makes no claims about hosted service availability.
