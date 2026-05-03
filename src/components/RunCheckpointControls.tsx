"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { RunStatus } from "@/lib/types";

async function postStage(url: string, payload: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok || !response.body) {
    throw new Error((await response.text()) || "Stage request failed.");
  }

  const reader = response.body.getReader();
  while (true) {
    const { done } = await reader.read();
    if (done) break;
  }
}

export function RefinedPromptControl({
  runId,
  executionFailed,
  refinementFailed,
  status,
  refinedPrompt,
}: {
  runId: string;
  executionFailed: boolean;
  refinementFailed: boolean;
  status: RunStatus;
  refinedPrompt: string;
}) {
  const router = useRouter();
  const [prompt, setPrompt] = useState(refinedPrompt);
  const [error, setError] = useState("");
  const [activeAction, setActiveAction] = useState<"refinement" | "execution" | null>(null);
  const [isPending, startTransition] = useTransition();
  const canRun = status === "awaiting_refinement" || status === "failed";
  const isRunning = activeAction !== null || isPending;
  const primaryLabel = executionFailed ? "Retry executors" : "Approve and run executors";
  const pendingPrimaryLabel = executionFailed ? "Retrying executors..." : "Running executors...";

  async function runStage(
    action: "refinement" | "execution",
    url: string,
    payload: unknown,
    failureMessage: string,
  ) {
    setError("");
    setActiveAction(action);
    startTransition(() => router.refresh());
    try {
      await postStage(url, payload);
      startTransition(() => router.refresh());
    } catch (stageError) {
      setError(stageError instanceof Error ? stageError.message : failureMessage);
    } finally {
      setActiveAction(null);
    }
  }

  if (!canRun) return null;

  return (
    <section className="panel stack" style={{ marginTop: 18 }}>
      <div>
        <h2>Confirm refined prompt</h2>
        <p>Edit the refined prompt before sending it to the executor models.</p>
      </div>
      <label>
        Refined prompt
        <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} style={{ minHeight: 220 }} />
      </label>
      {error ? <p className="error">{error}</p> : null}
      {activeAction ? (
        <p className="status-line" aria-live="polite">
          {activeAction === "refinement"
            ? "Retrying refinement. The model call is running..."
            : "Running executors. The model calls are in progress..."}
        </p>
      ) : null}
      <div className="card-actions" style={{ justifyContent: "flex-start" }}>
        {refinementFailed ? (
          <button
            className="secondary"
            type="button"
            onClick={() => runStage("refinement", `/api/runs/${runId}/refine`, {}, "Unable to retry refinement.")}
            disabled={isRunning}
          >
            {activeAction === "refinement" ? "Retrying refinement..." : "Retry refinement"}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() =>
            runStage(
              "execution",
              `/api/runs/${runId}/execute`,
              { refinedPrompt: prompt },
              "Unable to start executors.",
            )
          }
          disabled={!prompt.trim() || isRunning}
        >
          {activeAction === "execution" ? pendingPrimaryLabel : primaryLabel}
        </button>
      </div>
    </section>
  );
}

export function ReviewControl({
  runId,
  status,
  defaultInstructions,
  reviewFailed,
}: {
  runId: string;
  status: RunStatus;
  defaultInstructions: string;
  reviewFailed: boolean;
}) {
  const router = useRouter();
  const [reviewInstructions, setReviewInstructions] = useState(defaultInstructions);
  const [error, setError] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (status !== "awaiting_review" && !reviewFailed) return null;

  async function runReviewer() {
    setError("");
    setIsRunning(true);
    startTransition(() => router.refresh());
    try {
      await postStage(`/api/runs/${runId}/review`, { reviewInstructions });
      startTransition(() => router.refresh());
    } catch (stageError) {
      setError(stageError instanceof Error ? stageError.message : "Unable to start reviewer.");
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <section className="panel stack" style={{ marginTop: 18 }}>
      <div>
        <h2>{reviewFailed ? "Retry reviewer" : "Guide the reviewer"}</h2>
        <p>Add anything you want the reviewer to pay special attention to after reading the executor outputs.</p>
      </div>
      <label>
        Reviewer instructions
        <textarea
          value={reviewInstructions}
          onChange={(event) => setReviewInstructions(event.target.value)}
          placeholder="Example: Focus on gaps, unsupported claims, and which answer is most actionable."
        />
      </label>
      {error ? <p className="error">{error}</p> : null}
      {isRunning ? (
        <p className="status-line" aria-live="polite">
          Running reviewer. The model call is in progress...
        </p>
      ) : null}
      <button type="button" onClick={runReviewer} disabled={isRunning || isPending}>
        {isRunning ? "Running reviewer..." : reviewFailed ? "Retry reviewer" : "Start reviewer"}
      </button>
    </section>
  );
}

export function SynthesisControl({
  runId,
  status,
  defaultInstructions,
  synthesisFailed,
}: {
  runId: string;
  status: RunStatus;
  defaultInstructions: string;
  synthesisFailed: boolean;
}) {
  const router = useRouter();
  const [synthesisInstructions, setSynthesisInstructions] = useState(defaultInstructions);
  const [error, setError] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (status !== "awaiting_synthesis" && !synthesisFailed) return null;

  async function runSynthesis() {
    setError("");
    setIsRunning(true);
    startTransition(() => router.refresh());
    try {
      await postStage(`/api/runs/${runId}/synthesize`, { synthesisInstructions });
      startTransition(() => router.refresh());
    } catch (stageError) {
      setError(stageError instanceof Error ? stageError.message : "Unable to start synthesis.");
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <section className="panel stack" style={{ marginTop: 18 }}>
      <div>
        <h2>{synthesisFailed ? "Retry synthesis" : "Guide the synthesis"}</h2>
        <p>Add final direction for tone, structure, audience, or what to preserve from the assembly.</p>
      </div>
      <label>
        Synthesis instructions
        <textarea
          value={synthesisInstructions}
          onChange={(event) => setSynthesisInstructions(event.target.value)}
          placeholder="Example: Make the final answer concise, practical, and include a ranked recommendation."
        />
      </label>
      {error ? <p className="error">{error}</p> : null}
      {isRunning ? (
        <p className="status-line" aria-live="polite">
          Running synthesis. The model call is in progress...
        </p>
      ) : null}
      <button type="button" onClick={runSynthesis} disabled={isRunning || isPending}>
        {isRunning ? "Synthesizing..." : synthesisFailed ? "Retry synthesis" : "Start synthesis"}
      </button>
    </section>
  );
}
