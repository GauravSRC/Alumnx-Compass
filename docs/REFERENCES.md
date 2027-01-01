# Sources and implementation references

## Historical design brief

- Alumnx AI Labs, [Talent Hunt](https://alumnx.com/fde-talent-hunt), [primary company and program overview](https://docs.google.com/document/d/12lz4L7rbOod86ouZ_ir5pd_uwySbnuw6uUKwNaZcd84/edit), [About](https://docs.google.com/document/d/1XV5_rqBboCG7tc4SBrIL7GI1VSVTtpEV2TO4MlVrtyk/edit) and [Jobs](https://alumnx.com/jobs). Official text exports were read and hashed locally. Full source documents are excluded from Git.
- Alumnx AI FDE Talent Hunt Participant Guide.pdf, supplied locally. All 12 pages were read using PDF.js. Pages 1–2 give dates and participation, 3–7 requirements, 8–9 scoring and submission, 10–12 MCP setup. SHA-256 `ce9fd04d796e4ab988e0dc1d96511b5406ccd23023b64d24f8f2cb1a254d21db`. The event registry is a summary. The paper's illustrative screenshots do not supply facts.
- The owner's brief described patterns from [Kahiye](https://github.com/GauravSRC/kahiye-au-voice-agent), [Anvaya](https://github.com/GauravSRC/anvaya-learning), [Zippto](https://github.com/GauravSRC/Zippto-Night-Owl), [Opportunity Pulse](https://github.com/GauravSRC/Opportunity-Pulse), [LekhaGuard](https://github.com/GauravSRC/lekhaguard-patram) and [Backed](https://github.com/GauravSRC/backed-campaigns). The implementation uses original code. The design borrows the concepts of strict schemas, quote spans, frozen evaluations, visible score components and revision-specific receipts.

## Technical references

- [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output), [tokens](https://ai.google.dev/gemini-api/docs/tokens), [JavaScript usage metadata](https://googleapis.github.io/js-genai/release_docs/classes/types.GenerateContentResponseUsageMetadata.html) and [pricing](https://ai.google.dev/gemini-api/docs/pricing).
- [MCP v1 TypeScript client](https://ts.sdk.modelcontextprotocol.io/client), [Next.js setup](https://nextjs.org/docs/app/getting-started/installation), [Node releases](https://nodejs.org/en/about/previous-releases).
- [Supabase anonymous access](https://supabase.com/docs/guides/auth/auth-anonymous), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [private Storage](https://supabase.com/docs/guides/storage/security/access-control), [uploads](https://supabase.com/docs/guides/storage/uploads/standard-uploads), [pricing](https://supabase.com/pricing).
- [Vercel limits](https://vercel.com/docs/functions/limitations), [Node runtimes](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [Hobby](https://vercel.com/docs/plans/hobby) and [eligibility](https://vercel.com/pricing).
- [Mozilla PDF.js](https://github.com/mozilla/pdf.js/blob/master/examples/node/getinfo.mjs), [Mammoth](https://github.com/mwilliamson/mammoth.js). The public DOCX reader uses [fflate](https://github.com/101arrowz/fflate) and native XML parsing. Mammoth is used only on the optional server. The lockfile lists exact package versions and licenses. PDF.js and Google GenAI use Apache-2.0, Mammoth uses BSD-2-Clause, Next.js, React, the MCP client and Supabase JS use MIT. Lucide icons use ISC with Feather-derived assets under MIT. Retain dependency copyright notices.

## Further reading suggested by the brief

[ALCE](https://aclanthology.org/2023.emnlp-main.398/), [RAGAs](https://aclanthology.org/2024.eacl-demo.16/), [SkillSpan](https://aclanthology.org/2022.naacl-main.366/), [ConFit v2](https://aclanthology.org/2025.findings-acl.661/), [reciprocal rank fusion](https://cormack.uwaterloo.ca/cormack/cormacksigir09-rrf.pdf) and [bounded agent patterns](https://www.anthropic.com/research/building-effective-agents) provide background. Their benchmark gains and datasets are not used as evidence for this app.
