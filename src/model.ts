import "dotenv/config";
import { AsyncLocalStorage } from "node:async_hooks";
import { google } from "@ai-sdk/google";
import { openai } from "@ai-sdk/openai";
import { anthropic } from "@ai-sdk/anthropic";
import type { LanguageModel } from "ai";

export type CallRecord = {
  modelId: string;
  ms: number;
  inputTokens: number;
  outputTokens: number; // includes reasoning tokens
  reasoningTokens: number;
};

// The eval runs each gradeAnswer() inside callLog.run([], ...) so it can see
// every model call that grade made (tokens + latency) without changing gradeAnswer's return shape.
export const callLog = new AsyncLocalStorage<CallRecord[]>();

// MODEL looks like "google:gemini-3.5-flash-lite". Change it in .env.
export function getModel(): LanguageModel {
  const spec = process.env.MODEL ?? "google:gemini-3.5-flash-lite";
  const [provider, ...rest] = spec.split(":");
  const id = rest.join(":");
  if (!id) throw new Error(`MODEL should look like provider:model-id, got "${spec}"`);

  let model;
  switch (provider) {
    case "google":
      model = google(id);
      break;
    case "openai":
      model = openai(id);
      break;
    case "anthropic":
      model = anthropic(id);
      break;
    default:
      throw new Error(`Unknown provider "${provider}". Use google, openai, or anthropic, or add your own.`);
  }

  // Record tokens and latency of each call. A plain Proxy rather than the SDK's wrapLanguageModel,
  // so this file still works when a test mocks the "ai" module.
  return new Proxy(model, {
    get(target, prop, receiver) {
      if (prop !== "doGenerate") return Reflect.get(target, prop, receiver);
      return async (options: Parameters<typeof target.doGenerate>[0]) => {
        const start = performance.now();
        const result = await target.doGenerate(options);
        callLog.getStore()?.push({
          modelId: id,
          ms: performance.now() - start,
          inputTokens: result.usage.inputTokens.total ?? 0,
          outputTokens: result.usage.outputTokens.total ?? 0,
          reasoningTokens: result.usage.outputTokens.reasoning ?? 0,
        });
        return result;
      };
    },
  });
}
