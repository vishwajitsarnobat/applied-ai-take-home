// USD per 1M tokens (standard paid tier, text input, prompts under 200k tokens).
// Source: https://aistudio.google.com/docs/pricing (read 2026-11-30). The free tier costs $0 but is
// rate-limited and Google may use the data, so these are the prices a real deployment would pay.
// Output price applies to thinking tokens too.
export const PRICES: Record<string, { input: number; output: number }> = {
  "gemini-3.1-flash-lite": { input: 0.25, output: 1.5 },
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
  "gemini-3-flash-preview": { input: 0.5, output: 3 },
  "gemini-3.6-flash": { input: 0.75, output: 3.75 }, // rises to $1.50 / $7.50 on 2027-01-01
  "gemini-3.8-flash": { input: 0.75, output: 3.75 }, // rises to $1.50 / $7.50 on 2027-01-01
  "gemini-4-hydrogen": { input: 1.5, output: 7.5 },
  "gemini-3.1-pro-preview": { input: 2, output: 12 },
  // Not listed on the pricing page: gemini-3.5-flash, gemini-3.7-flash, gemma-4-*, *-latest aliases.
};

export function costUsd(modelId: string, inputTokens: number, outputTokens: number): number | null {
  const p = PRICES[modelId];
  return p ? (inputTokens * p.input + outputTokens * p.output) / 1e6 : null;
}
