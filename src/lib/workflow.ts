import { generateText, Output, type LanguageModelUsage } from "ai";
import { z } from "zod";
import { resolveModelId } from "@/lib/model-catalog";
import { getModel, estimateCostUsd, systemPromptFor } from "@/lib/providers";
import { reviewerOutputSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { Council, CouncilMember, CouncilRole, Provider, RunStageName, RunStageStatus, RunStatus } from "@/lib/types";

export type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type GenerationResult = {
  text: string;
  usage?: LanguageModelUsage;
  finishReason?: string;
  latencyMs: number;
};

export const encoder = new TextEncoder();

export function jsonLine(payload: unknown) {
  return encoder.encode(`${JSON.stringify(payload)}\n`);
}

export function enqueueEvent(controller: ReadableStreamDefaultController<Uint8Array>, payload: unknown) {
  try {
    controller.enqueue(jsonLine(payload));
  } catch {
    // The browser can cancel the stream after navigation or refresh. Persistence is the source of truth.
  }
}

export function closeStream(controller: ReadableStreamDefaultController<Uint8Array>) {
  try {
    controller.close();
  } catch {
    // The stream may already be closed/cancelled by the client.
  }
}

export async function updateRun(
  supabase: SupabaseClient,
  runId: string,
  status: RunStatus,
  errorMessage?: string | null,
) {
  await supabase
    .from("runs")
    .update({
      status,
      error_message: errorMessage ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId);
}

export async function updateStage(
  supabase: SupabaseClient,
  runId: string,
  stage: RunStageName,
  status: "pending" | "running" | "completed" | "failed",
  errorMessage?: string | null,
) {
  await supabase
    .from("run_stages")
    .update({
      status,
      started_at: status === "running" ? new Date().toISOString() : undefined,
      completed_at: status === "completed" || status === "failed" ? new Date().toISOString() : undefined,
      error_message: errorMessage ?? null,
    })
    .eq("run_id", runId)
    .eq("stage", stage);
}

export async function logCall({
  supabase,
  runId,
  userId,
  provider,
  model,
  role,
  inputText,
  outputText,
  usage,
  finishReason,
  latencyMs,
  errorMessage,
}: {
  supabase: SupabaseClient;
  runId: string;
  userId: string;
  provider: Provider;
  model: string;
  role: CouncilRole;
  inputText: string;
  outputText: string | null;
  usage?: LanguageModelUsage;
  finishReason?: string;
  latencyMs: number | null;
  errorMessage?: string | null;
}) {
  await supabase.from("llm_calls").insert({
    run_id: runId,
    user_id: userId,
    provider,
    model,
    role,
    input_text: inputText,
    output_text: outputText,
    input_tokens: usage?.inputTokens ?? null,
    output_tokens: usage?.outputTokens ?? null,
    reasoning_tokens: usage?.outputTokenDetails?.reasoningTokens ?? usage?.reasoningTokens ?? null,
    estimated_cost_usd: estimateCostUsd(model, usage),
    latency_ms: latencyMs,
    finish_reason: finishReason ?? null,
    error_message: errorMessage ?? null,
  });
}

export async function logStageAttempt({
  supabase,
  runId,
  userId,
  stage,
  status,
  provider,
  model,
  councilMemberId,
  outputText,
  errorMessage,
  metadata,
}: {
  supabase: SupabaseClient;
  runId: string;
  userId: string;
  stage: RunStageName;
  status: RunStageStatus;
  provider: Provider;
  model: string;
  councilMemberId?: string | null;
  outputText?: string | null;
  errorMessage?: string | null;
  metadata?: Record<string, unknown>;
}) {
  await supabase.from("run_stage_attempts").insert({
    run_id: runId,
    user_id: userId,
    stage,
    status,
    council_member_id: councilMemberId ?? null,
    provider,
    model,
    output_text: outputText ?? null,
    error_message: errorMessage ?? null,
    metadata: metadata ?? {},
  });
}

export async function callText(member: CouncilMember, prompt: string): Promise<GenerationResult> {
  const started = Date.now();
  const result = await generateText({
    model: getModel(member.provider, member.model),
    system: systemPromptFor(member.role, member.instructions),
    prompt,
  });

  return {
    text: result.text,
    usage: result.usage,
    finishReason: result.finishReason,
    latencyMs: Date.now() - started,
  };
}

export function memberModel(member: CouncilMember) {
  return resolveModelId(member.provider, member.model);
}

export function executorPrompt(refinedPrompt: string) {
  return `Answer this prompt independently. Do not reference other models or the assembly.\n\nPrompt:\n${refinedPrompt}`;
}

export function reviewPrompt(
  refinedPrompt: string,
  responses: { provider: Provider; model: string; content: string }[],
  reviewInstructions: string,
) {
  return `Compare these independent model responses to the prompt. Identify strengths, gaps, disagreements, and the best material to preserve.

Additional reviewer instructions from the user:
${reviewInstructions || "No additional reviewer instructions."}

Prompt:
${refinedPrompt}

Responses:
${responses
  .map(
    (response, index) => `Response ${index + 1} (${response.provider}/${response.model}):\n${response.content}`,
  )
  .join("\n\n")}`;
}

export function synthesisPrompt(
  refinedPrompt: string,
  responses: { provider: Provider; model: string; content: string }[],
  review: string,
  synthesisInstructions: string,
) {
  return `Synthesize a final answer to the prompt using the strongest material from the model responses and the reviewer notes.

Additional synthesis instructions from the user:
${synthesisInstructions || "No additional synthesis instructions."}

Prompt:
${refinedPrompt}

Reviewer notes:
${review || "No reviewer notes were produced."}

Model responses:
${responses
  .map(
    (response, index) => `Response ${index + 1} (${response.provider}/${response.model}):\n${response.content}`,
  )
  .join("\n\n")}`;
}

export function enabledMembers(members: CouncilMember[]) {
  const enabled = members.filter((member) => member.enabled);
  return {
    refiner: enabled.find((member) => member.role === "refiner"),
    executors: enabled.filter((member) => member.role === "executor"),
    reviewer: enabled.find((member) => member.role === "reviewer"),
    synthesizer: enabled.find((member) => member.role === "synthesizer"),
  };
}

export async function loadRunCouncil(supabase: SupabaseClient, runId: string, userId: string) {
  const { data: run, error } = await supabase
    .from("runs")
    .select("*, councils(*, council_members(*))")
    .eq("id", runId)
    .eq("user_id", userId)
    .single();

  if (error || !run) {
    throw new Error("Inquiry not found.");
  }

  const council = run.councils as Council & { council_members: CouncilMember[] };
  return {
    run: run as { id: string; starter_prompt: string; refined_prompt: string | null },
    council,
    members: council.council_members,
  };
}

export async function runRefinement({
  supabase,
  userId,
  runId,
  council,
  members,
  starterPrompt,
  controller,
}: {
  supabase: SupabaseClient;
  userId: string;
  runId: string;
  council: Council;
  members: CouncilMember[];
  starterPrompt: string;
  controller: ReadableStreamDefaultController<Uint8Array>;
}) {
  const { refiner } = enabledMembers(members);
  let refinedPrompt = starterPrompt;

  if (council.refinement_enabled && refiner) {
    await updateRun(supabase, runId, "refining");
    await updateStage(supabase, runId, "refinement", "running");
    enqueueEvent(controller, { type: "stage", runId, stage: "refinement", status: "running" });
    const inputText = `Improve this starter prompt for a multi-model assembly:\n\n${starterPrompt}`;

    try {
      const result = await callText(refiner, inputText);
      refinedPrompt = result.text.trim() || starterPrompt;
      await supabase.from("runs").update({ refined_prompt: refinedPrompt }).eq("id", runId);
      await logCall({
        supabase,
        runId,
        userId,
        provider: refiner.provider,
        model: memberModel(refiner),
        role: "refiner",
        inputText,
        outputText: refinedPrompt,
        usage: result.usage,
        finishReason: result.finishReason,
        latencyMs: result.latencyMs,
      });
      await logStageAttempt({
        supabase,
        runId,
        userId,
        stage: "refinement",
        status: "completed",
        provider: refiner.provider,
        model: memberModel(refiner),
        councilMemberId: refiner.id,
        outputText: refinedPrompt,
        metadata: {
          latencyMs: result.latencyMs,
          finishReason: result.finishReason ?? null,
          usage: result.usage ?? null,
        },
      });
      await updateStage(supabase, runId, "refinement", "completed");
      await updateRun(supabase, runId, "awaiting_refinement");
      enqueueEvent(controller, { type: "stage", runId, stage: "refinement", status: "completed" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Refinement failed.";
      await logCall({
        supabase,
        runId,
        userId,
        provider: refiner.provider,
        model: memberModel(refiner),
        role: "refiner",
        inputText,
        outputText: null,
        latencyMs: null,
        errorMessage: message,
      });
      await logStageAttempt({
        supabase,
        runId,
        userId,
        stage: "refinement",
        status: "failed",
        provider: refiner.provider,
        model: memberModel(refiner),
        councilMemberId: refiner.id,
        errorMessage: message,
      });
      await updateStage(supabase, runId, "refinement", "failed", message);
      await updateRun(supabase, runId, "awaiting_refinement", message);
      enqueueEvent(controller, { type: "stage", runId, stage: "refinement", status: "failed", message });
    }
  } else {
    await supabase.from("runs").update({ refined_prompt: refinedPrompt }).eq("id", runId);
    await updateStage(supabase, runId, "refinement", "completed");
    await updateRun(supabase, runId, "awaiting_refinement");
  }
}

export async function runExecution({
  supabase,
  userId,
  runId,
  members,
  refinedPrompt,
  controller,
}: {
  supabase: SupabaseClient;
  userId: string;
  runId: string;
  members: CouncilMember[];
  refinedPrompt: string;
  controller: ReadableStreamDefaultController<Uint8Array>;
}) {
  const { executors, synthesizer } = enabledMembers(members);
  if (!executors.length || !synthesizer) {
    throw new Error("Assembly needs at least one enabled executor and one enabled synthesizer.");
  }

  await supabase.from("model_responses").delete().eq("run_id", runId);
  await supabase.from("reviews").delete().eq("run_id", runId);
  await supabase.from("syntheses").delete().eq("run_id", runId);
  await updateRun(supabase, runId, "executing");
  await updateStage(supabase, runId, "execution", "running");
  await updateStage(supabase, runId, "review", "pending");
  await updateStage(supabase, runId, "synthesis", "pending");
  enqueueEvent(controller, { type: "stage", runId, stage: "execution", status: "running" });

  const executorResults = await Promise.allSettled(
    executors.map(async (executor) => {
      const inputText = executorPrompt(refinedPrompt);
      const started = Date.now();
      try {
        const result = await callText(executor, inputText);
        await supabase.from("model_responses").insert({
          run_id: runId,
          user_id: userId,
          council_member_id: executor.id,
          provider: executor.provider,
          model: memberModel(executor),
          role: "executor",
          content: result.text,
          latency_ms: result.latencyMs,
        });
        await logCall({
          supabase,
          runId,
          userId,
          provider: executor.provider,
          model: memberModel(executor),
          role: "executor",
          inputText,
          outputText: result.text,
          usage: result.usage,
          finishReason: result.finishReason,
          latencyMs: result.latencyMs,
        });
        await logStageAttempt({
          supabase,
          runId,
          userId,
          stage: "execution",
          status: "completed",
          provider: executor.provider,
          model: memberModel(executor),
          councilMemberId: executor.id,
          outputText: result.text,
          metadata: {
            latencyMs: result.latencyMs,
            finishReason: result.finishReason ?? null,
            usage: result.usage ?? null,
          },
        });
        return result.text;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Executor call failed.";
        await supabase.from("model_responses").insert({
          run_id: runId,
          user_id: userId,
          council_member_id: executor.id,
          provider: executor.provider,
          model: memberModel(executor),
          role: "executor",
          content: "",
          error_message: message,
          latency_ms: Date.now() - started,
        });
        await logCall({
          supabase,
          runId,
          userId,
          provider: executor.provider,
          model: memberModel(executor),
          role: "executor",
          inputText,
          outputText: null,
          latencyMs: Date.now() - started,
          errorMessage: message,
        });
        await logStageAttempt({
          supabase,
          runId,
          userId,
          stage: "execution",
          status: "failed",
          provider: executor.provider,
          model: memberModel(executor),
          councilMemberId: executor.id,
          errorMessage: message,
          metadata: {
            latencyMs: Date.now() - started,
          },
        });
        throw error;
      }
    }),
  );

  const successfulCount = executorResults.filter(
    (result) => result.status === "fulfilled" && Boolean(result.value.trim()),
  ).length;

  if (!successfulCount) {
    await updateStage(supabase, runId, "execution", "failed", "All executor model calls failed.");
    throw new Error("All executor model calls failed.");
  }

  await updateStage(supabase, runId, "execution", "completed");
  await updateRun(supabase, runId, "awaiting_review");
  enqueueEvent(controller, { type: "stage", runId, stage: "execution", status: "completed" });
}

export async function rerunExecutor({
  supabase,
  userId,
  runId,
  responseId,
  members,
  refinedPrompt,
}: {
  supabase: SupabaseClient;
  userId: string;
  runId: string;
  responseId: string;
  members: CouncilMember[];
  refinedPrompt: string;
}) {
  const { data: response, error } = await supabase
    .from("model_responses")
    .select("id, council_member_id")
    .eq("id", responseId)
    .eq("run_id", runId)
    .eq("user_id", userId)
    .single();

  if (error || !response) throw new Error("Executor response not found.");
  if (!response.council_member_id) throw new Error("This executor response is no longer linked to an assembly member.");

  const executor = members.find((member) => member.id === response.council_member_id && member.role === "executor");
  if (!executor) throw new Error("Executor assembly member not found.");

  const inputText = executorPrompt(refinedPrompt);
  const started = Date.now();
  await updateRun(supabase, runId, "executing", null);
  await updateStage(supabase, runId, "execution", "running");
  await supabase
    .from("model_responses")
    .update({ content: "", error_message: null, latency_ms: null })
    .eq("id", responseId)
    .eq("user_id", userId);

  try {
    const result = await callText(executor, inputText);
    await supabase
      .from("model_responses")
      .update({
        provider: executor.provider,
        model: memberModel(executor),
        content: result.text,
        error_message: null,
        latency_ms: result.latencyMs,
      })
      .eq("id", responseId)
      .eq("user_id", userId);
    await logCall({
      supabase,
      runId,
      userId,
      provider: executor.provider,
      model: memberModel(executor),
      role: "executor",
      inputText,
      outputText: result.text,
      usage: result.usage,
      finishReason: result.finishReason,
      latencyMs: result.latencyMs,
    });
    await logStageAttempt({
      supabase,
      runId,
      userId,
      stage: "execution",
      status: "completed",
      provider: executor.provider,
      model: memberModel(executor),
      councilMemberId: executor.id,
      outputText: result.text,
      metadata: {
        latencyMs: result.latencyMs,
        finishReason: result.finishReason ?? null,
        usage: result.usage ?? null,
      },
    });
    await supabase.from("reviews").delete().eq("run_id", runId);
    await supabase.from("syntheses").delete().eq("run_id", runId);
    await updateStage(supabase, runId, "execution", "completed");
    await updateStage(supabase, runId, "review", "pending");
    await updateStage(supabase, runId, "synthesis", "pending");
    await updateRun(supabase, runId, "awaiting_review", null);
  } catch (retryError) {
    const message = retryError instanceof Error ? retryError.message : "Executor call failed.";
    await supabase
      .from("model_responses")
      .update({ content: "", error_message: message, latency_ms: Date.now() - started })
      .eq("id", responseId)
      .eq("user_id", userId);
    await logCall({
      supabase,
      runId,
      userId,
      provider: executor.provider,
      model: memberModel(executor),
      role: "executor",
      inputText,
      outputText: null,
      latencyMs: Date.now() - started,
      errorMessage: message,
    });
    await logStageAttempt({
      supabase,
      runId,
      userId,
      stage: "execution",
      status: "failed",
      provider: executor.provider,
      model: memberModel(executor),
      councilMemberId: executor.id,
      errorMessage: message,
      metadata: {
        latencyMs: Date.now() - started,
      },
    });

    const { count } = await supabase
      .from("model_responses")
      .select("id", { count: "exact", head: true })
      .eq("run_id", runId)
      .eq("user_id", userId)
      .is("error_message", null)
      .neq("content", "");
    if (count) {
      await updateStage(supabase, runId, "execution", "completed");
      await updateRun(supabase, runId, "awaiting_review", null);
    } else {
      await updateStage(supabase, runId, "execution", "failed", message);
      await updateRun(supabase, runId, "failed", message);
    }
    throw retryError;
  }
}

export async function runReview({
  supabase,
  userId,
  runId,
  members,
  refinedPrompt,
  reviewInstructions,
  controller,
}: {
  supabase: SupabaseClient;
  userId: string;
  runId: string;
  members: CouncilMember[];
  refinedPrompt: string;
  reviewInstructions: string;
  controller: ReadableStreamDefaultController<Uint8Array>;
}) {
  const { reviewer } = enabledMembers(members);
  const { data: responses = [] } = await supabase
    .from("model_responses")
    .select("provider, model, content")
    .eq("run_id", runId)
    .is("error_message", null);
  const successfulResponses = (responses ?? []).filter((response) => response.content?.trim()) as {
    provider: Provider;
    model: string;
    content: string;
  }[];

  if (!successfulResponses.length) throw new Error("No successful executor responses are available.");
  if (!reviewer) {
    await updateStage(supabase, runId, "review", "completed");
    await updateRun(supabase, runId, "awaiting_synthesis");
    return;
  }

  await supabase.from("reviews").delete().eq("run_id", runId);
  await updateRun(supabase, runId, "reviewing");
  await updateStage(supabase, runId, "review", "running");
  enqueueEvent(controller, { type: "stage", runId, stage: "review", status: "running" });
  const inputText = reviewPrompt(refinedPrompt, successfulResponses, reviewInstructions);
  const started = Date.now();

  try {
    const result = await generateText({
      model: getModel(reviewer.provider, reviewer.model),
      system: systemPromptFor("reviewer", reviewer.instructions),
      output: Output.object({ schema: reviewerOutputSchema }),
      prompt: inputText,
    });
    const output = result.output as z.infer<typeof reviewerOutputSchema>;
    await supabase.from("reviews").insert({
      run_id: runId,
      user_id: userId,
      provider: reviewer.provider,
      model: memberModel(reviewer),
      comparison: output.comparison,
      strengths: output.strengths,
      gaps: output.gaps,
      recommendation: output.recommendation,
    });
    await logCall({
      supabase,
      runId,
      userId,
      provider: reviewer.provider,
      model: memberModel(reviewer),
      role: "reviewer",
      inputText,
      outputText: JSON.stringify(output),
      usage: result.usage,
      finishReason: result.finishReason,
      latencyMs: Date.now() - started,
    });
    await logStageAttempt({
      supabase,
      runId,
      userId,
      stage: "review",
      status: "completed",
      provider: reviewer.provider,
      model: memberModel(reviewer),
      councilMemberId: reviewer.id,
      outputText: `${output.comparison}\n\nRecommendation: ${output.recommendation}`,
      metadata: {
        latencyMs: Date.now() - started,
        finishReason: result.finishReason ?? null,
        usage: result.usage ?? null,
      },
    });
    await updateStage(supabase, runId, "review", "completed");
    await updateRun(supabase, runId, "awaiting_synthesis");
    enqueueEvent(controller, { type: "stage", runId, stage: "review", status: "completed" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Review failed.";
    await logCall({
      supabase,
      runId,
      userId,
      provider: reviewer.provider,
      model: memberModel(reviewer),
      role: "reviewer",
      inputText,
      outputText: null,
      latencyMs: Date.now() - started,
      errorMessage: message,
    });
    await logStageAttempt({
      supabase,
      runId,
      userId,
      stage: "review",
      status: "failed",
      provider: reviewer.provider,
      model: memberModel(reviewer),
      councilMemberId: reviewer.id,
      errorMessage: message,
      metadata: {
        latencyMs: Date.now() - started,
      },
    });
    await updateStage(supabase, runId, "review", "failed", message);
    throw error;
  }
}

export async function runSynthesis({
  supabase,
  userId,
  runId,
  members,
  refinedPrompt,
  synthesisInstructions,
  controller,
}: {
  supabase: SupabaseClient;
  userId: string;
  runId: string;
  members: CouncilMember[];
  refinedPrompt: string;
  synthesisInstructions: string;
  controller: ReadableStreamDefaultController<Uint8Array>;
}) {
  const { synthesizer } = enabledMembers(members);
  if (!synthesizer) throw new Error("Assembly needs an enabled synthesizer.");

  const { data: responses = [] } = await supabase
    .from("model_responses")
    .select("provider, model, content")
    .eq("run_id", runId)
    .is("error_message", null);
  const successfulResponses = (responses ?? []).filter((response) => response.content?.trim()) as {
    provider: Provider;
    model: string;
    content: string;
  }[];
  if (!successfulResponses.length) throw new Error("No successful executor responses are available.");

  const { data: reviews = [] } = await supabase
    .from("reviews")
    .select("comparison, recommendation")
    .eq("run_id", runId);
  const reviewSummary = (reviews ?? [])
    .map((review) => `${review.comparison}\n\nRecommendation: ${review.recommendation}`)
    .join("\n\n");

  await supabase.from("syntheses").delete().eq("run_id", runId);
  await updateRun(supabase, runId, "synthesizing");
  await updateStage(supabase, runId, "synthesis", "running");
  enqueueEvent(controller, { type: "stage", runId, stage: "synthesis", status: "running" });

  const inputText = synthesisPrompt(refinedPrompt, successfulResponses, reviewSummary, synthesisInstructions);
  try {
    const result = await callText(synthesizer, inputText);
    await supabase.from("syntheses").insert({
      run_id: runId,
      user_id: userId,
      provider: synthesizer.provider,
      model: memberModel(synthesizer),
      content: result.text,
    });
    await logCall({
      supabase,
      runId,
      userId,
      provider: synthesizer.provider,
      model: memberModel(synthesizer),
      role: "synthesizer",
      inputText,
      outputText: result.text,
      usage: result.usage,
      finishReason: result.finishReason,
      latencyMs: result.latencyMs,
    });
    await logStageAttempt({
      supabase,
      runId,
      userId,
      stage: "synthesis",
      status: "completed",
      provider: synthesizer.provider,
      model: memberModel(synthesizer),
      councilMemberId: synthesizer.id,
      outputText: result.text,
      metadata: {
        latencyMs: result.latencyMs,
        finishReason: result.finishReason ?? null,
        usage: result.usage ?? null,
      },
    });
    await updateStage(supabase, runId, "synthesis", "completed");
    await updateRun(supabase, runId, "completed");
    enqueueEvent(controller, { type: "stage", runId, stage: "synthesis", status: "completed" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Synthesis failed.";
    await logCall({
      supabase,
      runId,
      userId,
      provider: synthesizer.provider,
      model: memberModel(synthesizer),
      role: "synthesizer",
      inputText,
      outputText: null,
      latencyMs: null,
      errorMessage: message,
    });
    await logStageAttempt({
      supabase,
      runId,
      userId,
      stage: "synthesis",
      status: "failed",
      provider: synthesizer.provider,
      model: memberModel(synthesizer),
      councilMemberId: synthesizer.id,
      errorMessage: message,
    });
    await updateStage(supabase, runId, "synthesis", "failed", message);
    throw error;
  }
}
