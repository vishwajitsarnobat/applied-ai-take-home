# Eval results behind REPORT.md

Each file is the raw output of one `npm run eval` run: every grade with the model's full reply, tokens and latency.
To print the summary, run `npm run report -- results/<file>.json` (no API calls).
Add `--misses all` to list every grade that disagrees with the professor.

| File | Grader version (`src/grader.ts`) | Model | Answers × runs |
|---|---|---|---|
| `baseline-3.5-flash-lite.json` | original (`86fc2e8`) | gemini-3.5-flash-lite | all 60 × 3 |
| `baseline-gemini-3.1-flash-lite.json` | original (`86fc2e8`) | gemini-3.1-flash-lite | all 60 × 1 |
| `v1-rubric.json` | full rubric + JSON (`b66db64`) | gemini-3.5-flash-lite | dev 30 × 1 |
| `v2-dev.json` | final (`fb49120`) | gemini-3.5-flash-lite | dev 30 × 3 |
| `v2-test-3.5-flash-lite.json` | final (`fb49120`) | gemini-3.5-flash-lite | held-out 30 × 3 |
| `v2-test-3.1-flash-lite.json` | final (`fb49120`) | gemini-3.1-flash-lite | held-out 30 × 1 |
| `v2-test-gemini-4-hydrogen.json` | final (`fb49120`) | gemini-4-hydrogen | 10 held-out × 1 (free-tier daily quota; 1 errored) |
| `adv-baseline.json` | original (`86fc2e8`) | gemini-3.5-flash-lite | 6 adversarial × 3 |
| `adv-v2.json` | final (`fb49120`) | gemini-3.5-flash-lite | 6 adversarial × 3 |

`src/grader.ts` has not changed since `fb49120`. Dev and held-out are the fixed split in `src/split.ts`.
The adversarial answers are in `eval/adversarial.jsonl`.
The `gemini-3.8-flash` run is not included: every call returned 503 "high demand", so it holds no grades.
