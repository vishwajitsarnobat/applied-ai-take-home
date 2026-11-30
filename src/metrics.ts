// Agreement metrics between the grader and the professor on a 0-4 scale.
// A null AI score (unparseable reply) counts as a miss for exact/adjacent and is left out of kappa/MAE.

export type Pair = { prof: number; ai: number | null };

export type Metrics = {
  n: number;
  exact: number; // share with ai === prof
  adjacent: number; // share with |ai - prof| <= 1
  qwk: number; // quadratic weighted kappa (chance-corrected; 1 = perfect, 0 = chance)
  mae: number; // mean |ai - prof|
  bias: number; // mean (ai - prof); > 0 means the grader is too generous
  unparsed: number; // share of null scores
  confusion: number[][]; // [prof][ai]
};

const K = 5; // scores 0..4

export function quadraticWeightedKappa(pairs: { prof: number; ai: number }[]): number {
  const n = pairs.length;
  if (n === 0) return NaN;
  const observed = Array.from({ length: K }, () => Array(K).fill(0));
  const profHist = Array(K).fill(0);
  const aiHist = Array(K).fill(0);
  for (const { prof, ai } of pairs) {
    observed[prof][ai]++;
    profHist[prof]++;
    aiHist[ai]++;
  }
  let num = 0;
  let den = 0;
  for (let i = 0; i < K; i++) {
    for (let j = 0; j < K; j++) {
      const w = (i - j) ** 2 / (K - 1) ** 2;
      num += w * observed[i][j];
      den += (w * profHist[i] * aiHist[j]) / n;
    }
  }
  return den === 0 ? 1 : 1 - num / den;
}

export function computeMetrics(pairs: Pair[]): Metrics {
  const n = pairs.length;
  const scored = pairs.filter((p): p is { prof: number; ai: number } => p.ai !== null);
  const confusion = Array.from({ length: K }, () => Array(K).fill(0));
  for (const p of scored) confusion[p.prof][p.ai]++;
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
  return {
    n,
    exact: scored.filter((p) => p.ai === p.prof).length / n,
    adjacent: scored.filter((p) => Math.abs(p.ai - p.prof) <= 1).length / n,
    qwk: quadraticWeightedKappa(scored),
    mae: mean(scored.map((p) => Math.abs(p.ai - p.prof))),
    bias: mean(scored.map((p) => p.ai - p.prof)),
    unparsed: (n - scored.length) / n,
    confusion,
  };
}
