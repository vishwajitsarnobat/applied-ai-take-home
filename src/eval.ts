import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { loadAnswers, loadQuestions } from "./data";
import { gradeAnswer } from "./grader";
import { callLog, type CallRecord } from "./model";
import { splitOf } from "./split";

// Grades answers and saves every result, with tokens and latency per grade.
//   npm run eval -- --tag baseline --runs 3 --split all --concurrency 4
// Then: npm run report -- results/baseline.json
const { values: args } = parseArgs({
  options: {
    tag: { type: "string", default: "latest" },
    runs: { type: "string", default: "1" },
    split: { type: "string", default: "all" }, // all | dev | test
    concurrency: { type: "string", default: "4" },
    limit: { type: "string" }, // grade at most this many answers (for models with a small daily quota)
    answers: { type: "string", default: "data/answers.jsonl" }, // e.g. eval/adversarial.jsonl
  },
});

const questions = loadQuestions();
const allAnswers = loadAnswers(args.answers);
const split = splitOf(allAnswers);
const answers = allAnswers
  .filter((a) => args.split === "all" || split.get(a.id) === args.split)
  .slice(0, args.limit ? Number(args.limit) : undefined);
const runs = Number(args.runs);

const jobs = Array.from({ length: runs }, (_, run) => answers.map((a) => ({ a, run }))).flat();
const results: unknown[] = [];
let next = 0;
let failures = 0;
let retries = 0;

async function worker() {
  while (next < jobs.length) {
    const { a, run } = jobs[next++];
    const question = questions.find((q) => q.id === a.questionId)!;
    let calls: CallRecord[] = [];
    let start = performance.now();
    try {
      // Free-tier models often answer 503 "high demand" or 429. Wait and retry those so an
      // overloaded API isn't counted as a wrong grade; latency is measured on the attempt that worked.
      let result;
      for (let attempt = 0; ; attempt++) {
        calls = [];
        start = performance.now();
        try {
          result = await callLog.run(calls, () => gradeAnswer(question, a.answer));
          break;
        } catch (err) {
          const msg = String(err) + JSON.stringify((err as { lastError?: unknown }).lastError ?? "");
          // A per-day quota won't recover by waiting a minute, so stop instead of retrying.
          if (/PerDay/.test(msg)) {
            next = jobs.length; // stop handing out jobs; the rest would fail the same way
            throw new Error("Daily free-tier quota used up for this model");
          }
          if (attempt >= 5 || !/high demand|503|429|quota|RESOURCE_EXHAUSTED|UNAVAILABLE/i.test(msg)) throw err;
          retries++;
          await new Promise((r) => setTimeout(r, 5000 * 2 ** attempt));
        }
      }
      results.push({
        id: a.id, questionId: a.questionId, split: split.get(a.id), run,
        professorScore: a.professorScore, aiScore: result.score, raw: result.raw,
        ms: performance.now() - start, calls,
      });
      process.stdout.write(result.score === null ? "?" : String(result.score));
    } catch (err) {
      failures++;
      results.push({
        id: a.id, questionId: a.questionId, split: split.get(a.id), run,
        professorScore: a.professorScore, aiScore: null, raw: "", error: String(err),
        ms: performance.now() - start, calls,
      });
      process.stdout.write("x");
    }
  }
}

const started = Date.now();
await Promise.all(Array.from({ length: Number(args.concurrency) }, worker));

mkdirSync("results", { recursive: true });
const file = `results/${args.tag}.json`;
writeFileSync(
  file,
  JSON.stringify({ tag: args.tag, model: process.env.MODEL, runs, split: args.split, date: new Date().toISOString(), results }, null, 2),
);
console.log(`\nGraded ${results.length} (${failures} errors, ${retries} retries) in ${((Date.now() - started) / 1000).toFixed(0)}s. Saved to ${file}`);
