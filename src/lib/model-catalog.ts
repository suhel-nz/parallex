import type { Provider } from "@/lib/types";

export type ModelOption = {
  id: string;
  label: string;
  provider: Provider;
  description: string;
};

export const modelCatalog = {
  openai: [
    {
      id: "gpt-5.5",
      label: "GPT-5.5",
      provider: "openai",
      description: "Frontier OpenAI model option. Cost estimate is disabled until official pricing is confirmed.",
    },
    {
      id: "gpt-5.4-mini",
      label: "GPT-5.4 Mini",
      provider: "openai",
      description: "Strong mini model for coding, computer use, and agent workflows.",
    },
    {
      id: "gpt-5.4",
      label: "GPT-5.4",
      provider: "openai",
      description: "Flagship model for complex reasoning and professional work.",
    },
    {
      id: "gpt-5.4-nano",
      label: "GPT-5.4 Nano",
      provider: "openai",
      description: "Cheaper GPT-5.4-class model for high-volume simple tasks.",
    },
  ],
  anthropic: [
    {
      id: "claude-sonnet-4-6",
      label: "Claude Sonnet 4.6",
      provider: "anthropic",
      description: "Best speed and intelligence balance in the Claude 4.6 family.",
    },
    {
      id: "claude-opus-4-7",
      label: "Claude Opus 4.7",
      provider: "anthropic",
      description: "Most capable Claude model for complex reasoning and agentic coding.",
    },
    {
      id: "claude-haiku-4-5-20251001",
      label: "Claude Haiku 4.5",
      provider: "anthropic",
      description: "Fast Claude model with near-frontier intelligence.",
    },
  ],
  google: [
    {
      id: "gemini-3.1-flash-lite-preview",
      label: "Gemini 3.1 Flash Lite Preview",
      provider: "google",
      description: "Lightweight Gemini 3.1 preview model for fast, lower-cost council roles.",
    },
    {
      id: "gemini-3.1-pro-preview",
      label: "Gemini 3.1 Pro Preview",
      provider: "google",
      description: "Most capable Gemini 3.1 preview option for advanced reasoning roles.",
    },
    {
      id: "gemini-3-flash-preview",
      label: "Gemini 3 Flash Preview",
      provider: "google",
      description: "Balanced Gemini 3 preview model for speed, scale, and frontier intelligence.",
    },
  ],
} satisfies Record<Provider, ModelOption[]>;

export const defaultModelByProvider = {
  openai: "gpt-5.4-mini",
  anthropic: "claude-sonnet-4-6",
  google: "gemini-3-flash-preview",
} satisfies Record<Provider, string>;

const legacyModelReplacements: Record<string, string> = {
  "gpt-4.1-mini": "gpt-5.4-mini",
  "claude-3-5-haiku-latest": "claude-sonnet-4-6",
  "gemini-2.0-flash": "gemini-3-flash-preview",
};

export function modelsForProvider(provider: Provider) {
  return modelCatalog[provider];
}

export function modelLabel(modelId: string) {
  return Object.values(modelCatalog)
    .flat()
    .find((model) => model.id === modelId)?.label ?? modelId;
}

export function resolveModelId(provider: Provider, modelId: string) {
  const replacement = legacyModelReplacements[modelId] ?? modelId;
  const knownModel = modelCatalog[provider].find((model) => model.id === replacement);
  return knownModel?.id ?? replacement;
}

export function providerForModel(modelId: string) {
  const replacement = legacyModelReplacements[modelId] ?? modelId;
  return Object.entries(modelCatalog).find(([, models]) =>
    models.some((model) => model.id === replacement),
  )?.[0] as Provider | undefined;
}
