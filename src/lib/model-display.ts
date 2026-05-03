import { modelLabel, resolveModelId } from "@/lib/model-catalog";
import type { Provider } from "@/lib/types";

const providerNames: Record<Provider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
};

export function providerDisplayName(provider: Provider) {
  return providerNames[provider];
}

export function friendlyModelName(provider: Provider, model: string) {
  const resolved = resolveModelId(provider, model);
  return modelLabel(resolved);
}

export function providerModelDisplay(provider: Provider, model: string) {
  return `${providerDisplayName(provider)} · ${friendlyModelName(provider, model)}`;
}

