import { anthropic } from "@ai-sdk/anthropic";
import { google } from "@ai-sdk/google";
import { openai } from "@ai-sdk/openai";
import type { LanguageModelUsage } from "ai";
import { resolveModelId } from "@/lib/model-catalog";
import type { CouncilRole, Provider } from "@/lib/types";

const PRICING_PER_MILLION: Record<string, { input: number; output: number }> = {
  "gpt-5.4": { input: 2.5, output: 15 },
  "gpt-5.4-mini": { input: 0.75, output: 4.5 },
  "gpt-5.4-nano": { input: 0.2, output: 1.25 },
  "gpt-4.1-mini": { input: 0.4, output: 1.6 },
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "claude-opus-4-7": { input: 5, output: 25 },
  "claude-sonnet-4-6": { input: 3, output: 15 },
  "claude-haiku-4-5-20251001": { input: 0.8, output: 4 },
  "claude-3-5-haiku-latest": { input: 0.8, output: 4 },
  "claude-3-5-sonnet-latest": { input: 3, output: 15 },
  "gemini-3.1-pro-preview": { input: 2, output: 12 },
  "gemini-3.1-flash-lite-preview": { input: 0.25, output: 1.5 },
  "gemini-3-pro-preview": { input: 2, output: 12 },
  "gemini-3-flash-preview": { input: 0.5, output: 3 },
  "gemini-2.0-flash": { input: 0.1, output: 0.4 },
  "gemini-1.5-flash": { input: 0.075, output: 0.3 },
};

export function getModel(provider: Provider, model: string) {
  const modelId = resolveModelId(provider, model);
  if (provider === "openai") return openai(modelId);
  if (provider === "anthropic") return anthropic(modelId);
  return google(modelId);
}

export function estimateCostUsd(model: string, usage?: LanguageModelUsage) {
  if (!usage) return null;
  const pricing = PRICING_PER_MILLION[model];
  if (!pricing) return null;

  const inputTokens = usage.inputTokens ?? 0;
  const outputTokens = usage.outputTokens ?? 0;
  return (inputTokens * pricing.input + outputTokens * pricing.output) / 1_000_000;
}

export function systemPromptFor(role: CouncilRole, instructions: string) {
  const base = {
    refiner:
      "You refine rough user prompts into clearer, more actionable prompts while preserving intent.",
    executor:
      "You answer the refined prompt independently. Be useful, concrete, and honest about uncertainty.",
    reviewer:
      "You compare model responses, find strengths, gaps, disagreements, and risks.",
    synthesizer:
      "You synthesize the best parts of multiple model responses into one strong final answer.",
  } satisfies Record<CouncilRole, string>;

  return `${base[role]}\n\nAssembly member instructions:\n${instructions || "Use sound judgment."}`;
}
