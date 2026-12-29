# Evidence and limits

The [historical receipt](../artifacts/public/offline.json) was measured on clean revision `f6389e67531d7a8d993c4a1e7174a9d6563b7503`. It uses the 148 sections of the two official text exports and guide summaries, hash `7d0391b4c3bdea7a10d0cdef7cd74ddc6dcf311cccb6ba926253c08657ec63d9`. Run `npm run kb:sync -- --local` followed by `npm run eval:offline`. An absent or changed export is reported as not run for the frozen set. A new version needs reviewed source IDs and labels. CI uses no live secrets and can run the fictional benchmark alone.

## Knowledge

Seventy scenarios were frozen before measurement. Each specifies source IDs, required strings, expected handling and forbidden claims independent of generation. Cases cover comparisons, follow-ups, missing facts, partial information, challenges, prompt injection, qualifiers and a few Hinglish questions. Labels are developer-authored, without independent annotation. Development errors informed fixes. Treat the held split as a diagnostic because all failure IDs were inspected.

| Mode | Strict fact, source and type | Held | Expected section included | Execution failures |
|---|---:|---:|---:|---:|
| Full context, deterministic selection | 57/70 | 21/26 | 61/61 by construction | 0 |
| Lexical top ten, deterministic selection | 57/70 | 21/26 | 60/61 | 0 |

Both variants returned evidence on all 61 positive or partial cases. The nine others include a clarification. Exact quote checks passed for returned spans. Thirteen cases missed at least one strict requirement, including plan follow-ups, schedule details and curriculum questions. See row IDs in the receipt. Lexical selection and checking took approximately 0.93 ms p50 and 1.44 ms p95 in this specific local run. These exclude network and generation. A matching substring does not establish semantic support. The narrow forbidden-string check cannot establish the absence of all unsupported critical claims.

Live evaluation is **not run**. `npm run eval:live` uses the active frozen snapshot, the same Gemini model, prompt, temperature, output limit and failure accounting for each method. It can incur up to 280 attempts including repair across 140 case-method pairs. Review pricing before running. A checkpoint stores usage and progress under ignored local output. Manually review critical fees, guarantees, dates, unsupported parts, semantic support and relevance before submission. The full-context baseline includes every admissible primary and guide section. About is used separately to check disagreement.

## Job ranking

Twelve fictional role families each have ten candidate slots and one duplicate, six families per split. Cases use missing fields, uncertain degree status, overlapping employment, excluded coursework, wrong tasks, experience gaps and work-mode conflicts. Grades were frozen by slot before measurement. A directly supported, compatible role gets 3, a useful partial match 2, a stretch or unresolved match 1 and a mismatch 0. The scenarios share one construction template. Family counts are small, so even a narrow bootstrap interval has limited meaning. Corrections and unsafe links are tested separately.

| Held order, 6 families | nDCG@5 | Precision@3 | Hard conflicts in top three |
|---|---:|---:|---:|
| Fictional retrieval order | 0.286 | 0 | 6 |
| Skill overlap | 0.570 | 0.333 | 6 |
| Eligibility and evidence | 0.962 | 1.000 | 0 |

All 120 fictional URLs matched the original strings, 157/157 cited profile spans matched and 12 duplicates were removed. nDCG uses gain 2^grade − 1 and log2(rank + 1) for ranks starting at one. Zero ideal gain is undefined. Precision uses grade ≥2 and denominator three, including missing slots. The receipt has reproducible 1,000-resample family intervals, candidate counts and undefined flags. Unjudged live pairs have no scores. A real comparison needs one fixed, completely judged portal pool and a separate test of search expansion. No inference about hiring, portal improvement, semantic correctness or the real labor market follows from these fixtures.

## Verification

Use `npm test` for local contracts including PGlite with emulated auth and storage schemas, the SDK mocks and actual parsers. Run `npm run build` before `npm run test:e2e`. The suite starts the production server and tests both files, evidence, corrections, preferences, ratings, history, isolation, deletion and four widths. The separate hosted RLS, provider probes and deployed browser checks require real credentials. `npm run verify:release` fails closed without those checks. Ignored receipts describe the precise code under test. The optional notebook checks the shared metric example and reanalyzes the historical report.
