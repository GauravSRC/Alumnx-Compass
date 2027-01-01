# Optional Kaggle evidence review
Historical experiment only. The portfolio demo and verification workflow run without Kaggle.

1. Import `notebooks/alumnx_compass_eval.ipynb`, enable Internet, select accelerator None and use Python 3. A public clone must be accessible.
2. Paste the final SHA printed by `npm run handoff` into REPO_REF. Leave REPO_URL unchanged. Run all cells. The notebook fetches that commit, checks detached HEAD, installs tabulate with the notebook interpreter and reads fictional fixtures and `artifacts/public/offline.json`.
3. Download `/kaggle/working/alumnx_compass_eval.zip`. It includes a manifest with separate checkout and historical measurement SHAs, metrics, failed case IDs, a ranking plot and README. An earlier checkpoint preserves partial output.
4. Optional model availability only — set CHECK_MODEL to True, enter a verified GEMINI_MODEL and enable Kaggle Secret GEMINI_API_KEY. No generation, training, Jobs credentials, uploaded datasets or Hugging Face account are needed.

The TypeScript evaluation runs in the project. The notebook checks metric parity on the shared golden input, then analyzes the committed receipt. The chart shows synthetic relevance. It cannot establish real job quality.
