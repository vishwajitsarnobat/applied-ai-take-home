import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { computeMetrics, type Metrics } from "./metrics";
import { costUsd } from "./pricing";
import { SUSPECT_LABELS } from "./split";
import type { CallRecord } from "./model";

// Summarise one or more eval result files.
//   npm run report -- results/baseline.json [results/v2.json ...] [--misses dev]
type Row = {
  id: string; questionId: string; split: "dev" | "test"; run: number;
  professorScore: number; aiScore: number | null; raw: string; error?: string;
  ms: number; calls: CallRecord[];
};

const { values: opts, positionals: files } = parseArgs({
  allowPositionals: true,
  options: { misses: { type: "string" } }, // print wrong grades for this split (dev | test | all)
});

const pct = (x: number) => `${(100 * x).toFixed(0)}%`;
const f2 = (x: number) => x.toFixed(2);
const quantile = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};

// Metrics averaged over runs (each run is a full pass over the answers), plus the run-to-run range.
function summarise(rows: Row[]): { m: Metrics; exactRange: string } {
  const runs = [...new Set(rows.map((r) => r.run))];
  const perRun = runs.map((run) =>
    computeMetrics(rows.filter((r) => r.run === run).map((r) => ({ prof: r.professorScore, ai: r.aiScore }))),
  );
  const m = computeMetrics(rows.map((r) => ({ prof: r.professorScore, ai: r.aiScore })));
  const ex = perRun.map((p) => p.exact);
  return { m, exactRange: runs.length > 1 ? `${pct(Math.min(...ex))}-${pct(Math.max(...ex))}` : "-" };
}

function line(label: string, rows: Row[]) {
  if (rows.length === 0) return;
  const { m, exactRange } = summarise(rows);
  console.log(
    `  ${label.padEnd(26)} n=${String(m.n).padEnd(4)} exact ${pct(m.exact).padStart(4)} (runs ${exactRange.padEnd(7)})  ±1 ${pct(m.adjacent).padStart(4)}  QWK ${f2(m.qwk)}  MAE ${f2(m.mae)}  bias ${m.bias >= 0 ? "+" : ""}${f2(m.bias)}  unparsed ${pct(m.unparsed)}`,
  );
}

for (const file of files) {
  const data = JSON.parse(readFileSync(file, "utf8"));
  const rows: Row[] = data.results;
  console.log(`\n=== ${data.tag}  (${data.model}, ${data.runs} run(s), ${data.date})`);

  for (const split of ["all", "dev", "test"] as const) {
    const sr = rows.filter((r) => split === "all" || r.split === split);
    if (sr.length === 0) continue;
    console.log(`${split}:`);
    line("all answers", sr);
    line("without suspect labels", sr.filter((r) => !(r.id in SUSPECT_LABELS)));
    for (const q of ["q1", "q2", "q3"]) line(`  ${q}`, sr.filter((r) => r.questionId === q));
  }

  // Consistency: for each answer, do all runs give the same score?
  const byId = new Map<string, (number | null)[]>();
  for (const r of rows) byId.set(r.id, [...(byId.get(r.id) ?? []), r.aiScore]);
  if (data.runs > 1) {
    const stable = [...byId.values()].filter((s) => new Set(s).size === 1).length;
    console.log(`consistency: ${stable}/${byId.size} answers got the same score on every run`);
  }

  // Confusion matrix over all rows (rows = professor, cols = AI).
  const { m } = summarise(rows);
  console.log("confusion (row = professor, col = AI):\n       AI0 AI1 AI2 AI3 AI4");
  m.confusion.forEach((r, i) => console.log(`  P${i}  ${r.map((c) => String(c).padStart(3)).join(" ")}`));

  // Cost and speed per grade.
  const ok = rows.filter((r) => !r.error);
  const inTok = ok.map((r) => r.calls.reduce((s, c) => s + c.inputTokens, 0));
  const outTok = ok.map((r) => r.calls.reduce((s, c) => s + c.outputTokens, 0));
  const reasonTok = ok.map((r) => r.calls.reduce((s, c) => s + c.reasoningTokens, 0));
  const costs = ok.map((r) => r.calls.reduce((s, c) => s + (costUsd(c.modelId, c.inputTokens, c.outputTokens) ?? NaN), 0));
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const ms = ok.map((r) => r.ms);
  console.log(
    `cost/speed per grade: ${f2(avg(ok.map((r) => r.calls.length)))} calls, ${avg(inTok).toFixed(0)} in + ${avg(outTok).toFixed(0)} out tokens (${avg(reasonTok).toFixed(0)} thinking), ` +
      `$${(avg(costs) * 1000).toFixed(4)} per 1000 grades, latency p50 ${(quantile(ms, 0.5) / 1000).toFixed(2)}s p95 ${(quantile(ms, 0.95) / 1000).toFixed(2)}s`,
  );
  const errors = rows.filter((r) => r.error);
  if (errors.length) console.log(`errors: ${errors.length} (first: ${errors[0].error?.slice(0, 200)})`);

  if (opts.misses) {
    console.log(`\nmisses (${opts.misses}):`);
    for (const r of rows.filter((r) => (opts.misses === "all" || r.split === opts.misses) && r.aiScore !== r.professorScore)) {
      console.log(`- ${r.id} ${r.questionId} run${r.run} prof ${r.professorScore} ai ${r.aiScore}${r.id in SUSPECT_LABELS ? " [suspect label]" : ""}\n    ${r.raw.replace(/\s+/g, " ").slice(0, 300)}`);
    }
  }
}
