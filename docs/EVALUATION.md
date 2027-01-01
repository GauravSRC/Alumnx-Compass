# Evaluation

## Public release checks

Use Node 22, `npm ci`, `npx playwright install chromium` and `npm run verify:portfolio`. On a fresh Linux host the browser may also need Playwright’s system packages. [CI](../.github/workflows/check.yml) installs them with `--with-deps`.

The command scans tracked files and browser assets, runs formatting, ESLint, TypeScript, Vitest and a production build, then runs two independent Playwright suites and the offline evaluation. The demo launch intentionally supplies `VERCEL=1`, stale `APP_MODE=live` and missing provider settings. A second server on another port runs the original local fixtures. The suite does not send real credentials.

[Browser checks](../tests/e2e/portfolio.spec.ts) exercise source disagreement, partial and unsupported queries, real worker and Word extraction, edited evidence, reranking, privacy, accessibility and failure cases. They check for errors, unexpected requests and client-side configuration exposure. Contrast checks sample representative text in each theme. Testing Chromium at four widths cannot establish universal accessibility or compatibility.

`npm run verify:deployed -- --base-url https://alumnx-compass.vercel.app` checks two public health responses, requires the same commit on disk, origin/main and the server, and reruns the anonymous portfolio suite. For an unpushed preview add `--preview` and substitute its HTTPS origin. The [live integration gate](SELF_HOSTING.md) is separate.

## Synthetic and historical fixtures

The offline evaluation is separate from the public Atlas handbook. [Historical evidence](../artifacts/public/offline.json) retains the frozen measurement and failed cases. [Evaluation code](../scripts/eval.ts) computes the following from local fixtures.

| Experiment | Result | Interpretation |
| --- | --- | --- |
| Archived source snapshot, full context | 57/70 exact cases, 61/61 expected sections included | Inclusion alone cannot establish a correct response |
| Same snapshot, lexical retrieval | 57/70 exact cases, 60/61 expected sections included | Thirteen cases missed the exact rubric |
| Held fictional profiles, evidence ranker | 0.962 mean nDCG@5, 0 preference violations | Six profiles with authored labels |
| Same held profiles, keyword overlap | 0.570 mean nDCG@5, 6 preference violations | Same jobs and labels |

The knowledge rubric checks response type, required facts and source inclusion. A missing archived export or changed hash produces an explicit unavailable KB result in a fresh clone. The frozen texts are excluded from Git. The public questions and their exact citations are tested independently with the included handbook. The synthetic ranking benchmark runs with no exports using six development and six held profiles against the earlier small fictional pool.

These numbers describe controlled inputs. The repeated profile patterns, tiny held set and subjective labels limit their value as estimates. They measure neither job search quality on a live portal nor outcomes for actual visitors. Live Gemini, MCP and hosted Supabase calls have no measured result for this release. No paid evaluations or Kaggle run are required.


## Release record

The [sanitized receipt](../artifacts/public/portfolio.json) records the tested application revision, commands and results. The [CI run](https://github.com/GauravSRC/Alumnx-Compass/actions/runs/53175779502) and anonymous Playwright runs cover different environments. The public gate also runs the PDF worker journey against the development server to catch differences between development and production bundling.

Vercel is connected to GitHub main. A CLI preview built from a clean Git archive was checked before the production push. The first preview injected Vercel’s review toolbar and failed the external-request check. The verified preview disabled that toolbar for the preview deployment only. Standard project protection was restored after anonymous preview testing. Production checks used the canonical domain without authentication or extra headers.

One preview run stalled while loading at 360 pixels. Both the diagnostic rerun and the standard rerun passed all 15 journeys. Five further fresh 360-pixel sessions on each verified origin loaded the sample and reached 14 jobs. These functional checks cannot establish uptime.

The recorded SHA identifies the measured application before this report was committed. Compare [current health](https://alumnx-compass.vercel.app/api/health) and [main](https://github.com/GauravSRC/Alumnx-Compass/commits/main/) to inspect the running revision.
