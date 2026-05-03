export type Provider = "openai" | "anthropic" | "google";

export type CouncilRole = "refiner" | "executor" | "reviewer" | "synthesizer";

export type RunStatus =
  | "draft"
  | "refining"
  | "awaiting_refinement"
  | "executing"
  | "awaiting_review"
  | "reviewing"
  | "awaiting_synthesis"
  | "synthesizing"
  | "completed"
  | "failed";

export type RunStageName = "refinement" | "execution" | "review" | "synthesis";

export type RunStageStatus = "pending" | "running" | "completed" | "failed";

export type Council = {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  refinement_enabled: boolean;
  review_enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type CouncilMember = {
  id: string;
  council_id: string;
  user_id: string;
  role: CouncilRole;
  provider: Provider;
  model: string;
  instructions: string;
  enabled: boolean;
  created_at: string;
};

export type Run = {
  id: string;
  user_id: string;
  council_id: string;
  starter_prompt: string;
  refined_prompt: string | null;
  refined_prompt_approved_at: string | null;
  review_instructions: string | null;
  synthesis_instructions: string | null;
  status: RunStatus;
  error_message: string | null;
  created_at: string;
  updated_at: string;
};

export type RunStage = {
  id: string;
  run_id: string;
  user_id: string;
  stage: RunStageName;
  status: RunStageStatus;
  started_at: string | null;
  completed_at: string | null;
  error_message: string | null;
};

export type RunStageAttempt = {
  id: string;
  run_id: string;
  user_id: string;
  stage: RunStageName;
  status: RunStageStatus;
  council_member_id: string | null;
  provider: Provider;
  model: string;
  output_text: string | null;
  error_message: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type ModelResponse = {
  id: string;
  run_id: string;
  user_id: string;
  council_member_id: string | null;
  provider: Provider;
  model: string;
  role: CouncilRole;
  content: string;
  error_message: string | null;
  latency_ms: number | null;
  created_at: string;
};

export type Review = {
  id: string;
  run_id: string;
  user_id: string;
  provider: Provider;
  model: string;
  comparison: string;
  strengths: string[];
  gaps: string[];
  recommendation: string;
  created_at: string;
};

export type Synthesis = {
  id: string;
  run_id: string;
  user_id: string;
  provider: Provider;
  model: string;
  content: string;
  created_at: string;
};

export type LlmCall = {
  id: string;
  run_id: string | null;
  user_id: string;
  provider: Provider;
  model: string;
  role: CouncilRole;
  input_text: string;
  output_text: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  reasoning_tokens: number | null;
  estimated_cost_usd: number | null;
  latency_ms: number | null;
  finish_reason: string | null;
  error_message: string | null;
  created_at: string;
};

export type RunBundle = Run & {
  run_stages: RunStage[];
  run_stage_attempts: RunStageAttempt[];
  model_responses: ModelResponse[];
  reviews: Review[];
  syntheses: Synthesis[];
};

export const roleLabels: Record<CouncilRole, string> = {
  refiner: "Prompt refiner",
  executor: "Executor",
  reviewer: "Reviewer",
  synthesizer: "Synthesizer",
};

export const defaultModels: Record<Provider, string> = {
  openai: "gpt-5.4-mini",
  anthropic: "claude-sonnet-4-6",
  google: "gemini-3-flash-preview",
};
