import { createClient } from "@/lib/supabase/server";
import type { ModelResponse, Review, Run, RunStageAttempt, Synthesis } from "@/lib/types";

type StageTab = "refinement" | "executor" | "reviewer" | "synthesis";

const validTabs: StageTab[] = ["refinement", "executor", "reviewer", "synthesis"];

const tabToStage = {
  refinement: "refinement",
  executor: "execution",
  reviewer: "review",
  synthesis: "synthesis",
} as const;

const DEFAULT_ATTEMPT_LIMIT = 20;
const MAX_ATTEMPT_LIMIT = 50;

function parseLimit(value: string | null) {
  const parsed = Number(value ?? DEFAULT_ATTEMPT_LIMIT);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_ATTEMPT_LIMIT;
  return Math.min(Math.floor(parsed), MAX_ATTEMPT_LIMIT);
}

function parseOffset(value: string | null) {
  const parsed = Number(value ?? "0");
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.floor(parsed);
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return new Response("Authentication required.", { status: 401 });

  const url = new URL(req.url);
  const requestedTab = url.searchParams.get("tab");
  const tab: StageTab = validTabs.includes(requestedTab as StageTab) ? (requestedTab as StageTab) : "refinement";
  const attemptsOffset = parseOffset(url.searchParams.get("attemptsOffset"));
  const attemptsLimit = parseLimit(url.searchParams.get("attemptsLimit"));

  const { data: run, error: runError } = await supabase
    .from("runs")
    .select("id, refined_prompt, review_instructions, synthesis_instructions")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (runError || !run) return new Response("Run not found.", { status: 404 });

  const { data: attemptRows = [] } = await supabase
    .from("run_stage_attempts")
    .select("*")
    .eq("run_id", id)
    .eq("user_id", user.id)
    .eq("stage", tabToStage[tab])
    .order("created_at", { ascending: false })
    .range(attemptsOffset, attemptsOffset + attemptsLimit);

  const attemptsWithProbe = (attemptRows ?? []) as RunStageAttempt[];
  const attemptsHasMore = attemptsWithProbe.length > attemptsLimit;
  const attempts = attemptsHasMore ? attemptsWithProbe.slice(0, attemptsLimit) : attemptsWithProbe;

  let modelResponses: ModelResponse[] = [];
  let reviews: Review[] = [];
  let syntheses: Synthesis[] = [];

  if (tab === "executor") {
    const { data = [] } = await supabase
      .from("model_responses")
      .select("*")
      .eq("run_id", id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });
    modelResponses = (data ?? []) as ModelResponse[];
  } else if (tab === "reviewer") {
    const { data = [] } = await supabase
      .from("reviews")
      .select("*")
      .eq("run_id", id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    reviews = (data ?? []) as Review[];
  } else if (tab === "synthesis") {
    const { data = [] } = await supabase
      .from("syntheses")
      .select("*")
      .eq("run_id", id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    syntheses = (data ?? []) as Synthesis[];
  }

  const runData = run as Pick<Run, "refined_prompt" | "review_instructions" | "synthesis_instructions">;

  return Response.json({
    runId: id,
    tab,
    refinedPrompt: runData.refined_prompt,
    reviewInstructions: runData.review_instructions ?? "",
    synthesisInstructions: runData.synthesis_instructions ?? "",
    modelResponses,
    reviews,
    syntheses,
    attempts,
    attemptsOffset,
    attemptsLimit,
    attemptsHasMore,
  });
}
