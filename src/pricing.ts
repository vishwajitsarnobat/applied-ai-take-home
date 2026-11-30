// USD per 1M tokens (standard paid tier, text input, prompts under 200k tokens).
// Source: https://ai.google.dev/gemini-api/docs/pricing — check it before trusting the $ numbers.
// Output price applies to thinking tokens too.
export const PRICES: Record<string, { input: number; output: number }> = {
  "gemini-2.5-flash-lite": { input: 0.1, output: 0.4 },
  "gemini-2.5-flash": { input: 0.3, output: 2.5 },
  "gemini-2.5-pro": { input: 1.25, output: 10 },
};

export function costUsd(modelId: string, inputTokens: number, outputTokens: number): number | null {
  const p = PRICES[modelId];
  return p ? (inputTokens * p.input + outputTokens * p.output) / 1e6 : null;
}
