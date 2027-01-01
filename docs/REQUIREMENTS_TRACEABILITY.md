# Requirements and test map

| Reviewer question | Implementation | Reproduction |
| --- | --- | --- |
| Can a visitor start without credentials? | [Mode switch](../lib/mode.ts), [root](../app/page.tsx), [health](../app/api/health/route.ts) | [Mode tests](../tests/unit/portfolio.test.ts) and anonymous root, demo and unavailable API probes |
| Which facts support an answer? | [Atlas handbook and retrieval](../lib/demo/knowledge.ts), [source drawer](../components/demo/Panels.tsx) | Compare tracks, ask about the next cohort, try a refund question and inspect the receipt |
| Does a file leave the browser? | [Readers](../lib/demo/documents.ts), [sample generation](../scripts/assets.ts) | Real PDF worker, DOCX, controlled bad archives, locked and empty PDF checks with request monitoring |
| Why did a listing move? | [Fictional pool](../data/demo/jobs.json), [profile](../lib/resumes/profile.ts), [ranker](../lib/matching/rank.ts) | Change each preference, compare IDs and order, reset preferences, open a criterion |
| What persists? | [Events](../lib/demo/model.ts), [storage](../lib/demo/storage.ts) | Default expiry, consent, isolated browsers, migration, failed writes, stale tabs, deletion, export and reset |
| How are metrics produced? | [Local aggregation](../lib/demo/model.ts) | Submit ratings and compare the feedback, question and tone counts against the actual turns |
| Can the demo be used on a phone? | [Responsive styles](../components/demo/portfolio.css), [native dialogs](../components/demo/Panels.tsx) | Keyboard, focus restoration, reduced motion, contrast and overflow at 360, 390, 768 and 1440 pixels |
| Are services required? | [Server handler](../app/api/compass/route.ts), [self-hosting](SELF_HOSTING.md) | Server disabled publicly. [Local fixture suite](../tests/e2e/journey.spec.ts), [database](../tests/integration/db.test.ts) and [controlled provider tests](../tests/integration/providers.test.ts) exercise separate boundaries |
| Which revision is running? | [Release checks](../scripts/cli.ts), [CI](../.github/workflows/check.yml) | Compare the public health SHA to GitHub main and perform two anonymous probes followed by the [browser suite](../tests/e2e/portfolio.spec.ts) |

The historical challenge documents are archived for provenance. Their submission workflow is outside this release.
