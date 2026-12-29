# Engineering decisions

## One bounded TypeScript workflow

Next.js keeps the UI, server handlers, validation contracts and score definitions in one repository. A small corpus fits a full-context comparison. Ten BM25-style passages are the initial operational default. No embeddings are required. Both retrieval modes still use source precedence, exact spans and the same answer schema. The answer is extractive. This reduces paraphrase risk but can return long passages or choose a true, irrelevant line. No cross-user answer cache is used.

The guide's launch and results dates override conflicting program material. Challenge-specific parsing detects the known December and January formats. It is not a general contradiction detector. The primary KB takes precedence for program facts. The imported version and policy need review whenever formats change.

## Matching

Professional spans are classified as demonstrated, stated, adjacent, absent, contradicted or unknown. The evidence values are 1, 0.60, 0.25, 0 and 0, with unknown left out of the known total. A stated absence of evidence does not disqualify a person. Overlapping same-category month intervals count once. Only completed, explicitly bounded employment intervals contribute to the work duration. Stated minimum years without enough evidence remain unresolved.

Required evidence weighs 45, preferred evidence 15, task or role overlap 20, years 10 and confirmed preferences 10. Let W be total applicable weight, S the weighted sum of known values, U unknown weight. The interval is [S/W, (S+U)/W] and coverage is (W−U)/W. No known values yields an unscored result. Preferences are inapplicable until supplied. Missing requirements remain unknown. Hard conflicts sort last. Unresolved constraints or coverage below 0.60 enter the clarification group. Tie breakers are descending lower bound, descending coverage, original position and stable key. See [ranking configuration](../config/ranking.json). These are heuristics for candidate exploration. No hiring probabilities or employer decisions are produced.

The work-mode question simulates alternatives over the top three. A user can skip it or edit confirmed choices. Search history keeps the latest pool per conversation. Upload replacement, corrections and erasure clear derived listings and bookmarks. Refresh retains bookmarks only for surviving keys.

## Measurement and interface

Human feedback scopes to one reply. AI tone scopes to the prefix ending with the incoming user message. Worry about a career can coexist with a favorable rating. There is no combined satisfaction metric. Only genuine attempts contribute to usage. Local-only work adds zero new Gemini calls.

The rail, native dialog, keyboard composer, drop zone, theme wipe, save feedback, progress, focus indicators and reduced-motion fallback support the main tasks. Decorative decoding, tilt, swipes, fan-outs, animated counters, hold gestures, carousels and music were omitted. Legacy DOC conversion, OCR, embeddings, cross-encoders, GPU experiments and automated curriculum-gap mapping are outside the demonstrated scope.
