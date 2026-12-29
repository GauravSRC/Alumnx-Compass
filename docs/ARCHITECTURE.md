# Alumnx Compass architecture

[One-page PDF](ALUMNX_COMPASS_ARCHITECTURE.pdf) · [Editable SVG](architecture.svg) · [PNG](ALUMNX_COMPASS_ARCHITECTURE.png)

![Request paths and trust boundaries](ALUMNX_COMPASS_ARCHITECTURE.png)

Use `npm exec -- playwright install chromium` and `npm run diagram:render` to regenerate the PDF and PNG. Chromium runs only during development. The script checks label widths.

## A request from end to end

1. The App Router serves a static shell. The browser checks the active source hash and environment status, then establishes or resumes a Supabase anonymous session. The server verifies its Bearer token using Auth. A separate filesystem adapter supports local fixtures only.
2. A strict action discriminant dispatches chat, upload, correction, search, preference, save, feedback and erasure requests through one Node route. PostgreSQL serializes acquisition, rejects overlapping turns and reserves a bounded number of attempts. No function depends on work scheduled after its response.
3. A chat understanding call classifies topic and conversational tone. The server routes only to evidence selection or read-only searches. Structured actions bypass routing. Public progress reads the current lease stage. Gemini text goes through schema and evidence checks. The end user sees the final result, supporting excerpts and accounting.
4. A direct upload goes to a private owner path. The server retrieves it through the user's client and deletes the temporary object after reading its bytes. PDF.js and Mammoth produce exact page or paragraph spans. Review and corrections precede the explicit resume search. Keyword requests can run independently.
5. The official MCP client discovers schemas anew, invokes bounded searches, normalizes and deduplicates results. The first 15 listings can receive one batched task extraction. A deterministic matcher scores the saved pool. A preference update computes the previous order and displays local changes. Refresh makes a new request.
6. A conversation owns bounded JSON for turns, source excerpts, profile versions, corrections, preferences, the current search snapshot and ratings. Foreign keys constrain separate run and usage rows to the same owner. The server aggregates personal events or redacted operator counts. Query receipts use the recorded attempts. Insights also reconciles attempts interrupted before a turn was persisted.

## Boundaries and scale

Supabase stores authorized source versions separately. The active pointer changes atomically. Every new question checks the pointer and reuses an immutable section array by hash. The About document can corroborate or contradict challenge dates. A summarized guide registry controls logistics. The private operator can import a replacement overview.

The current implementation favors a small challenge deployment. A conversation is limited to 80 turns and approximately 1.8 million JSON characters. Personal history and operator summaries cover up to 100 and 500 recently updated conversations respectively. Expired run reservations settle on the next acquisition. A database queue, normalized evidence tables, server-side pagination and background retention jobs are possible scaling changes.
