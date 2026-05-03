import type { CouncilRole, Provider } from "@/lib/types";

export type DefaultCouncilMember = {
  role: CouncilRole;
  provider: Provider;
  model: string;
  instructions: string;
  enabled: boolean;
};

export const defaultCouncilDescription =
  "A general-purpose assembly for sharpening prompts, producing independent answers, stress-testing the responses, and synthesizing a stronger final output.";

export const defaultCouncilMembers = [
  {
    role: "refiner",
    provider: "google",
    model: "gemini-3-flash-preview",
    instructions:
      "Transform the starter prompt into a crisp execution brief for the rest of the assembly. Preserve the user's intent, remove ambiguity, define the expected output shape, call out assumptions, and add any missing context questions only when the prompt cannot be answered responsibly. Do not answer the prompt.",
    enabled: true,
  },
  {
    role: "executor",
    provider: "openai",
    model: "gpt-5.4-mini",
    instructions:
      "Answer the refined prompt as a pragmatic operator. Prioritize clear recommendations, implementation detail, tradeoffs, and concrete next steps. Avoid hedging unless uncertainty materially changes the answer.",
    enabled: true,
  },
  {
    role: "executor",
    provider: "anthropic",
    model: "claude-sonnet-4-6",
    instructions:
      "Answer the refined prompt as a careful critic and systems thinker. Surface hidden assumptions, risks, edge cases, ethical or privacy concerns, and places where the obvious answer may fail. Be constructive, not merely skeptical.",
    enabled: true,
  },
  {
    role: "executor",
    provider: "google",
    model: "gemini-3-flash-preview",
    instructions:
      "Answer the refined prompt as a creative strategist. Look for alternative framings, elegant simplifications, strong examples, and surprising but useful options. Keep the response structured enough for comparison.",
    enabled: true,
  },
  {
    role: "reviewer",
    provider: "anthropic",
    model: "claude-sonnet-4-6",
    instructions:
      "Compare the executor responses against the refined prompt. Identify the strongest ideas, factual or reasoning risks, missing coverage, contradictions, and style differences. Recommend what the synthesizer should keep, discard, and reconcile.",
    enabled: true,
  },
  {
    role: "synthesizer",
    provider: "openai",
    model: "gpt-5.4-mini",
    instructions:
      "Write the final answer as if you are accountable for its usefulness. Integrate the best executor ideas, incorporate the reviewer critique, resolve contradictions, remove duplication, and produce a polished response that is clearer and stronger than any single input.",
    enabled: true,
  },
] satisfies DefaultCouncilMember[];
