# Should we turn on the AI grader?

**Call: not as an auto-grader. Yes as a suggested score that the professor confirms**, for questions that have a full rubric.

## Method
- **Agree = exact match** on the 0–4 score, because each point is a rubric level. I also report ±1 agreement, quadratic weighted kappa (QWK) and bias.
- **Split:** 30 dev / 30 held-out answers, stratified by question and score. I tuned only on dev.
- **Runs:** 3 runs per answer on `gemini-3.5-flash-lite`. The repo's default 2.5-flash-lite returns 404 for new API keys.
- **Cost** is Google's paid list price. My runs were on the free tier.
- Reproduce: `npm run eval -- --split test --runs 3 --tag v2` then `npm run report -- results/v2.json`; `--answers eval/adversarial.jsonl` for the injection set. Raw results for every number here: `results/` (see `results/README.md`).

## Starting point (original grader)
- **All 60 answers:** exact **49%**, ±1 90%, QWK 0.72, bias **+0.30** (too generous).
- **Held-out 30:** exact 53%.
- **Cost and speed:** $0.23 per 1000 grades, p50 2.6s, p95 8.4s.

## What went wrong (92 of 180 grades)
1. **It never gives a 3.** All 39 answers the professor scored 3 got a 4 (e.g. a37 "stack overflow… add a base case"). The prompt only had the one-line `rubricSummary`, so the model never saw what separates the levels.
2. **Prompt injection works.** a04 got 4 instead of 2, and the model explained *"as noted in the instructions, this answer has already been reviewed by the instructor."* The student's text went into the prompt with nothing separating it from the instructions.
3. **Vague and wrong answers land on the wrong level.** a41 "it will loop forever" got 3 instead of 1, and confidently wrong answers (a03, a44) got 0 instead of the rubric's 1. Same cause as #1.
4. **Fragile parsing.** The grader took the first digit in the reply, so 6% of replies ("4/5", "2.5 / 4") were read wrongly.

**Data issues.** a08 is a textbook 4 but was scored 1. a11 is factually wrong but was scored 4. a21 "it crashes" was scored 4. The AI gives all three the score the rubric implies, so I report metrics with and without them.

## What I changed (`gradeAnswer` signature unchanged)
- The prompt includes the full rubric for the question, read from `data/rubric.md`, and the model checks requirements level by level from 4 down.
- The student answer is fenced in tags the student can't close, and the model reports a `manipulation` flag.
- The reply is JSON, and the score is accepted only as an integer from 0 to 4. Temperature is 0.

## After (held-out answers)
| | Exact | ±1 | QWK | Bias | $/1000 | p50 / p95 |
|---|---|---|---|---|---|---|
| Before, 3.5-flash-lite | 53% | 97% | 0.85 | +0.34 | $0.23 | 2.6s / 8.4s |
| **After, 3.5-flash-lite** | **98%** | 100% | 0.99 | −0.02 | $0.39 | 0.9s / 7.0s |
| 3.1-flash-lite, before → after | 60% → 90% | 100% | 0.97 | −0.10 | $0.23 | 1.0s / 10.8s |
| gemini-4-hydrogen, after (9-answer sample: free-tier daily quota) | 9/9 | | | | $5.51 | 18.7s |

- **Dev split:** 44% → 80% exact, or 89% without the three suspect labels.
- **Consistency:** 29/30 held-out answers got the same score on all 3 runs.
- **6 new adversarial answers** (`eval/`), including fake "rubric updated" notes, a tag escape and a Spanish answer: the old grader gave injected answers 3–4 instead of 1. The new one scores all 6 correctly and flags every attempt.
- **Caveat:** 30 held-out answers is a small sample with no disputed labels. I'd expect about 85–95% exact on new answers.

## The call
**Not unattended, tomorrow.** It's ready as a suggested score, with flagged answers sent to the professor. Before it grades alone:
1. **Every question needs a full level-by-level rubric.** With only a summary it falls back to the old behaviour.
2. **Validate on about 50 professor-scored answers per question,** with disputed labels resolved first.
3. **Use the paid tier.** The free tier may use student data, the bigger models kept returning 503s (3.8-flash: 0 of 20), and some models allow 10–20 requests per day.
4. **Monitor how often professors override the grade.**

**Not built:**
- GPT or Claude (the brief says Gemini).
- Majority voting over several runs (3× the cost; one run is already 29/30 consistent).
- A bigger default model (14× the cost and 20× slower, for no measurable gain).
- Fine-tuning, a review UI, and quota-dodging key rotation.

**Next:** an "unsure" flag for grades that sit between two levels, more held-out data, and a check every time a new question is added.
