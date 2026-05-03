"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { LocalizedDateTime } from "@/components/LocalizedDateTime";
import { MarkdownContent } from "@/components/MarkdownContent";
import { ProviderMark } from "@/components/ProviderMark";
import { friendlyModelName, providerDisplayName } from "@/lib/model-display";
import type { ModelResponse, Provider, Review, RunStageAttempt, Synthesis } from "@/lib/types";

type StageTab = "refinement" | "executor" | "reviewer" | "synthesis";

type RunTabPayload = {
  runId: string;
  tab: StageTab;
  refinedPrompt: string | null;
  reviewInstructions: string;
  synthesisInstructions: string;
  modelResponses: ModelResponse[];
  reviews: Review[];
  syntheses: Synthesis[];
  attempts: RunStageAttempt[];
  attemptsOffset: number;
  attemptsLimit: number;
  attemptsHasMore: boolean;
};

type TabData = {
  loaded: boolean;
  loading: boolean;
  error: string;
  refinedPrompt: string | null;
  reviewInstructions: string;
  synthesisInstructions: string;
  modelResponses: ModelResponse[];
  reviews: Review[];
  syntheses: Synthesis[];
  attempts: RunStageAttempt[];
  attemptsHasMore: boolean;
};

const ATTEMPT_PAGE_SIZE = 20;
const stageTabs: StageTab[] = ["refinement", "executor", "reviewer", "synthesis"];

function normalizeTab(tab: string | null): StageTab {
  return stageTabs.includes(tab as StageTab) ? (tab as StageTab) : "refinement";
}

function emptyTabData(defaults: {
  refinedPrompt: string | null;
  reviewInstructions: string;
  synthesisInstructions: string;
}): TabData {
  return {
    loaded: false,
    loading: false,
    error: "",
    refinedPrompt: defaults.refinedPrompt,
    reviewInstructions: defaults.reviewInstructions,
    synthesisInstructions: defaults.synthesisInstructions,
    modelResponses: [],
    reviews: [],
    syntheses: [],
    attempts: [],
    attemptsHasMore: false,
  };
}

function createInitialTabs(defaults: {
  refinedPrompt: string | null;
  reviewInstructions: string;
  synthesisInstructions: string;
}) {
  return {
    refinement: emptyTabData(defaults),
    executor: emptyTabData(defaults),
    reviewer: emptyTabData(defaults),
    synthesis: emptyTabData(defaults),
  } satisfies Record<StageTab, TabData>;
}

function CopyIcon({ copied = false }: { copied?: boolean }) {
  if (copied) {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path
          d="M20 6L9 17l-5-5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <rect x="9" y="9" width="11" height="11" rx="2" ry="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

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

function attemptStatus(status: string) {
  if (status === "completed") return "Completed";
  if (status === "failed") return "Failed";
  if (status === "running") return "Running";
  return "Pending";
}

function AttemptList({ attempts, emptyText }: { attempts: RunStageAttempt[]; emptyText: string }) {
  if (!attempts.length) return <p>{emptyText}</p>;

  return (
    <div className="attempt-list">
      {attempts.map((attempt) => (
        <details className="attempt-expander" key={attempt.id}>
          <summary>
            <span className="summary-left">
              <span className="chevron" aria-hidden="true">
                &gt;
              </span>
              <span className="summary-main">
                <strong className="provider-line">
                  <ProviderMark provider={attempt.provider} />
                  {providerDisplayName(attempt.provider)} · {friendlyModelName(attempt.provider, attempt.model)}
                </strong>
                <LocalizedDateTime className="mono summary-meta" dateStyle="medium" timeStyle="short" value={attempt.created_at} />
              </span>
            </span>
            <span className="summary-right">
              <span className={`status compact-status${attempt.status === "failed" ? " error" : ""}`}>
                {attemptStatus(attempt.status)}
              </span>
            </span>
          </summary>
          <div className="attempt-content stack">
            {attempt.error_message ? <p className="error">{attempt.error_message}</p> : null}
            {attempt.output_text?.trim() ? <MarkdownContent content={attempt.output_text} /> : <p className="muted">No output text.</p>}
          </div>
        </details>
      ))}
    </div>
  );
}

export function RunStageTabs({
  runId,
  refinedPrompt,
  refinedPromptProvider,
  refinedPromptModelId,
  reviewInstructions,
  synthesisInstructions,
  autoRefreshEnabled,
  runUpdatedAt,
}: {
  runId: string;
  refinedPrompt: string | null;
  refinedPromptProvider: Provider | null;
  refinedPromptModelId: string | null;
  reviewInstructions: string;
  synthesisInstructions: string;
  autoRefreshEnabled: boolean;
  runUpdatedAt: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [refinementEditing, setRefinementEditing] = useState(false);
  const [refinementDraft, setRefinementDraft] = useState<string | null>(null);
  const [reviewDraft, setReviewDraft] = useState<string | null>(null);
  const [synthesisDraft, setSynthesisDraft] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState("");
  const [copyError, setCopyError] = useState("");
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<StageTab>(() => {
    if (typeof window === "undefined") return "refinement";
    return normalizeTab(new URLSearchParams(window.location.search).get("tab"));
  });
  const [tabs, setTabs] = useState<Record<StageTab, TabData>>(() =>
    createInitialTabs({
      refinedPrompt,
      reviewInstructions,
      synthesisInstructions,
    }),
  );

  function replaceTabInUrl(tab: StageTab) {
    const next = new URL(window.location.href);
    next.searchParams.set("tab", tab);
    window.history.replaceState(window.history.state, "", `${next.pathname}?${next.searchParams.toString()}`);
  }

  function pushTabInUrl(tab: StageTab) {
    const next = new URL(window.location.href);
    next.searchParams.set("tab", tab);
    window.history.pushState(window.history.state, "", `${next.pathname}?${next.searchParams.toString()}`);
  }

  async function loadTab(tab: StageTab, options?: { appendAttempts?: boolean; force?: boolean }) {
    const current = tabs[tab];
    if (!current) return;
    if (current.loading) return;
    if (!options?.force && !options?.appendAttempts && current.loaded) return;

    const offset = options?.appendAttempts ? current.attempts.length : 0;

    setTabs((prev) => ({
      ...prev,
      [tab]: {
        ...prev[tab],
        loading: true,
        error: "",
      },
    }));

    try {
      const response = await fetch(
        `/api/runs/${runId}/tab-data?tab=${tab}&attemptsOffset=${offset}&attemptsLimit=${ATTEMPT_PAGE_SIZE}`,
      );
      if (!response.ok) {
        throw new Error((await response.text()) || "Unable to load tab data.");
      }
      const payload = (await response.json()) as RunTabPayload;

      setTabs((prev) => {
        const previousTab = prev[tab];
        const attempts = options?.appendAttempts ? [...previousTab.attempts, ...payload.attempts] : payload.attempts;

        return {
          ...prev,
          [tab]: {
            ...previousTab,
            loaded: true,
            loading: false,
            error: "",
            refinedPrompt: payload.refinedPrompt,
            reviewInstructions: payload.reviewInstructions,
            synthesisInstructions: payload.synthesisInstructions,
            modelResponses: payload.modelResponses,
            reviews: payload.reviews,
            syntheses: payload.syntheses,
            attempts,
            attemptsHasMore: payload.attemptsHasMore,
          },
        };
      });
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "Unable to load tab data.";
      setTabs((prev) => ({
        ...prev,
        [tab]: {
          ...prev[tab],
          loading: false,
          error: message,
        },
      }));
    }
  }

  useEffect(() => {
    const currentTab = normalizeTab(new URLSearchParams(window.location.search).get("tab"));
    const rawTab = new URLSearchParams(window.location.search).get("tab");
    if (rawTab !== currentTab) {
      replaceTabInUrl(currentTab);
    }

    const onPopstate = () => {
      const poppedTab = normalizeTab(new URLSearchParams(window.location.search).get("tab"));
      setActiveTab(poppedTab);
    };

    window.addEventListener("popstate", onPopstate);
    return () => window.removeEventListener("popstate", onPopstate);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadTab(activeTab);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, runId]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadTab(activeTab, { force: true });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runUpdatedAt]);

  function setTab(tab: StageTab) {
    setActiveTab(tab);
    const current = normalizeTab(new URLSearchParams(window.location.search).get("tab"));
    if (current === tab) return;
    pushTabInUrl(tab);
  }

  async function runAction(action: string, task: () => Promise<void>) {
    setError("");
    setActiveAction(action);
    try {
      await task();
      setTabs((prev) => ({
        ...prev,
        [activeTab]: {
          ...prev[activeTab],
          loaded: false,
        },
      }));
      startTransition(() => router.refresh());
    } catch (stageError) {
      setError(stageError instanceof Error ? stageError.message : "Unable to start stage.");
    } finally {
      setActiveAction(null);
    }
  }

  async function copyMarkdown(key: string, markdown: string) {
    setCopyError("");
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? "" : current));
      }, 1800);
    } catch {
      setCopyError("Unable to copy markdown right now.");
    }
  }

  const refinementState = tabs.refinement;
  const executorState = tabs.executor;
  const reviewerState = tabs.reviewer;
  const synthesisState = tabs.synthesis;

  const refinementText = refinementDraft ?? (refinementState.refinedPrompt ?? refinedPrompt ?? "");
  const reviewText = reviewDraft ?? (reviewerState.reviewInstructions || reviewInstructions || "");
  const synthesisText = synthesisDraft ?? (synthesisState.synthesisInstructions || synthesisInstructions || "");

  const refinementAttempts = useMemo(
    () => [...refinementState.attempts].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [refinementState.attempts],
  );
  const executionAttempts = useMemo(
    () => [...executorState.attempts].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [executorState.attempts],
  );
  const reviewAttempts = useMemo(
    () => [...reviewerState.attempts].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [reviewerState.attempts],
  );
  const synthesisAttempts = useMemo(
    () => [...synthesisState.attempts].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [synthesisState.attempts],
  );

  const latestReview = reviewerState.reviews[0] ?? null;
  const latestSynthesis = synthesisState.syntheses[0] ?? null;
  const hasSuccessfulExecutor = executorState.modelResponses.some(
    (response) => response.content?.trim() && !response.error_message,
  );
  const hasReviewerResult = Boolean(latestReview?.comparison?.trim());

  function executorMarkdown(response: ModelResponse, index: number) {
    const parts = [
      `### Executor #${index + 1} (${providerDisplayName(response.provider)} · ${friendlyModelName(response.provider, response.model)})`,
    ];
    if (response.error_message) parts.push(`> Error: ${response.error_message}`);
    if (response.content?.trim()) parts.push(response.content.trim());
    if (!response.error_message && !response.content?.trim()) parts.push("_Waiting for this executor response._");
    return parts.join("\n\n");
  }

  function reviewMarkdown(review: Review) {
    return [
      `### Reviewer (${providerDisplayName(review.provider)} · ${friendlyModelName(review.provider, review.model)})`,
      review.comparison?.trim() || "_Waiting for reviewer notes._",
      `**Recommendation:** ${review.recommendation?.trim() || "_None_"}`,
    ].join("\n\n");
  }

  function synthesisMarkdown(synthesis: Synthesis) {
    return [
      `### Synthesizer (${providerDisplayName(synthesis.provider)} · ${friendlyModelName(synthesis.provider, synthesis.model)})`,
      synthesis.content?.trim() || "_Waiting for synthesis._",
    ].join("\n\n");
  }

  return (
    <section className="panel stack" style={{ marginTop: 18 }}>
      <AutoRefresh enabled={autoRefreshEnabled && !activeAction && !isPending} intervalMs={5000} />

      <div className="subtab-bar" role="tablist" aria-label="Inquiry stage tabs">
        {stageTabs.map((tab, index) => {
          const active = tab === activeTab;
          const label =
            tab === "refinement"
              ? "Prompt refinement"
              : tab === "executor"
                ? "Executor"
                : tab === "reviewer"
                  ? "Reviewer"
                  : "Synthesis";
          return (
            <div className="subtab-item" key={tab}>
              <button aria-selected={active} className="subtab-button" onClick={() => setTab(tab)} role="tab" type="button">
                {label}
              </button>
              {index < stageTabs.length - 1 ? (
                <span className="subtab-chevron" aria-hidden="true">
                  &gt;
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      {copyError ? <p className="error">{copyError}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {activeAction ? <p className="status-line">Running {activeAction}. The model call is in progress...</p> : null}
      {tabs[activeTab].loading ? <p className="muted">Loading {activeTab}…</p> : null}
      {tabs[activeTab].error ? <p className="error">{tabs[activeTab].error}</p> : null}

      {activeTab === "refinement" ? (
        <div className="stack">
          <div className="row" style={{ justifyContent: "flex-start", gap: 12 }}>
            <h2>Prompt refinement</h2>
            <button
              className="secondary icon-copy-button"
              type="button"
              aria-label="Copy refined prompt markdown"
              onClick={() => void copyMarkdown("refined", refinementText.trim() || "_Waiting for refinement._")}
              disabled={copiedKey === "refined"}
            >
              <CopyIcon copied={copiedKey === "refined"} />
            </button>
          </div>
          {refinedPromptProvider && refinedPromptModelId ? (
            <p className="muted provider-line">
              <ProviderMark provider={refinedPromptProvider} />
              {providerDisplayName(refinedPromptProvider)} · {friendlyModelName(refinedPromptProvider, refinedPromptModelId)}
            </p>
          ) : (
            <p className="muted">No refiner model</p>
          )}

          {refinementEditing ? (
            <label>
              Refined prompt
              <textarea
                value={refinementText}
                onChange={(event) => setRefinementDraft(event.target.value)}
                style={{ minHeight: 220 }}
              />
            </label>
          ) : (
            <div className="card stack">
              <MarkdownContent content={refinementText.trim() || "_Waiting for refinement._"} />
            </div>
          )}

          <div className="card-actions" style={{ justifyContent: "flex-start" }}>
            <button className="secondary" type="button" onClick={() => setRefinementEditing((value) => !value)}>
              {refinementEditing ? "Done editing" : "Edit"}
            </button>
            <button
              className="secondary"
              type="button"
              onClick={() =>
                void runAction("refinement", async () => {
                  await postStage(`/api/runs/${runId}/refine`, {});
                })
              }
              disabled={Boolean(activeAction) || isPending}
            >
              Retry refinement
            </button>
            <button
              type="button"
              onClick={() =>
                void runAction("executors", async () => {
                  await postStage(`/api/runs/${runId}/execute`, { refinedPrompt: refinementText });
                  setReviewDraft(null);
                  setSynthesisDraft(null);
                })
              }
              disabled={Boolean(activeAction) || isPending || !refinementText.trim()}
            >
              Send refined prompt
            </button>
          </div>

          <div className="card stack">
            <h3>Refinement attempts</h3>
            <AttemptList attempts={refinementAttempts} emptyText="No refinement attempts yet." />
            {refinementState.attemptsHasMore ? (
              <button
                className="secondary"
                type="button"
                onClick={() => void loadTab("refinement", { appendAttempts: true, force: true })}
                disabled={refinementState.loading || Boolean(activeAction) || isPending}
              >
                Load more attempts
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {activeTab === "executor" ? (
        <div className="stack">
          <div className="row" style={{ justifyContent: "flex-start", gap: 12 }}>
            <h2>Executor responses</h2>
            <button
              className="secondary icon-copy-button"
              type="button"
              aria-label="Copy executor markdown"
              onClick={() =>
                void copyMarkdown(
                  "execution",
                  executorState.modelResponses.length
                    ? executorState.modelResponses.map((response, index) => executorMarkdown(response, index)).join("\n\n")
                    : "_Waiting for executor responses._",
                )
              }
              disabled={copiedKey === "execution"}
            >
              <CopyIcon copied={copiedKey === "execution"} />
            </button>
          </div>

          <div className="executor-stack">
            {executorState.modelResponses.map((response, index) => {
              const responseAttempts = executionAttempts.filter(
                (attempt) => attempt.council_member_id && attempt.council_member_id === response.council_member_id,
              );
              return (
                <details className="executor-expander" key={response.id}>
                  <summary>
                    <span className="summary-left">
                      <span className="chevron" aria-hidden="true">
                        &gt;
                      </span>
                      <span className="summary-main">
                        <span className="executor-title">Executor #{index + 1}</span>
                        <span className="muted summary-meta provider-line">
                          <ProviderMark provider={response.provider} />
                          {providerDisplayName(response.provider)} · {friendlyModelName(response.provider, response.model)}
                        </span>
                      </span>
                    </span>
                    <span className="summary-right">
                      <button
                        className="secondary icon-copy-button"
                        type="button"
                        aria-label={`Copy executor ${index + 1} markdown`}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          void copyMarkdown(`executor-${response.id}`, executorMarkdown(response, index));
                        }}
                        disabled={copiedKey === `executor-${response.id}`}
                      >
                        <CopyIcon copied={copiedKey === `executor-${response.id}`} />
                      </button>
                      <span className={`status compact-status${response.error_message ? " error" : ""}`}>
                        {response.error_message ? "Failed" : response.content ? "Available" : "Waiting"}
                      </span>
                    </span>
                  </summary>
                  <div className="executor-content stack">
                    {response.error_message ? <p className="error">{response.error_message}</p> : null}
                    {response.content ? <MarkdownContent content={response.content} /> : null}
                    {!response.content && !response.error_message ? <p>Waiting for this executor response.</p> : null}
                    <div className="card-actions" style={{ justifyContent: "flex-start" }}>
                      <button
                        className="secondary"
                        type="button"
                        onClick={() =>
                          void runAction(`executor-${index + 1}`, async () => {
                            const retryResponse = await fetch(`/api/runs/${runId}/executors/${response.id}/retry`, {
                              method: "POST",
                            });
                            if (!retryResponse.ok) {
                              throw new Error((await retryResponse.text()) || "Unable to retry executor.");
                            }
                          })
                        }
                        disabled={Boolean(activeAction) || isPending}
                      >
                        Retry executor
                      </button>
                    </div>
                    <div className="stack">
                      <h3>Attempt history</h3>
                      <AttemptList attempts={responseAttempts} emptyText="No attempts yet for this executor." />
                    </div>
                  </div>
                </details>
              );
            })}
            {!executorState.modelResponses.length ? <p>Waiting for executor responses.</p> : null}
          </div>

          {executorState.attemptsHasMore ? (
            <button
              className="secondary"
              type="button"
              onClick={() => void loadTab("executor", { appendAttempts: true, force: true })}
              disabled={executorState.loading || Boolean(activeAction) || isPending}
            >
              Load more attempts
            </button>
          ) : null}

          <div className="card-actions" style={{ justifyContent: "flex-start" }}>
            <button
              type="button"
              onClick={() =>
                void runAction("reviewer", async () => {
                  await postStage(`/api/runs/${runId}/review`, { reviewInstructions: reviewText });
                  setSynthesisDraft(null);
                })
              }
              disabled={Boolean(activeAction) || isPending || !hasSuccessfulExecutor}
            >
              {reviewAttempts.length ? "Retry reviewer" : "Start reviewer"}
            </button>
          </div>
        </div>
      ) : null}

      {activeTab === "reviewer" ? (
        <div className="stack">
          <div className="row" style={{ justifyContent: "flex-start", gap: 12 }}>
            <h2>Reviewer</h2>
            <button
              className="secondary icon-copy-button"
              type="button"
              aria-label="Copy reviewer markdown"
              onClick={() =>
                void copyMarkdown("review", latestReview ? reviewMarkdown(latestReview) : "_Waiting for reviewer notes._")
              }
              disabled={copiedKey === "review"}
            >
              <CopyIcon copied={copiedKey === "review"} />
            </button>
          </div>

          <div className="card stack">
            <h3>Latest reviewer response</h3>
            {latestReview ? (
              <>
                <p className="muted provider-line">
                  <ProviderMark provider={latestReview.provider} />
                  {providerDisplayName(latestReview.provider)} · {friendlyModelName(latestReview.provider, latestReview.model)}
                </p>
                <MarkdownContent content={latestReview.comparison} />
                <p>
                  <strong>Recommendation:</strong> {latestReview.recommendation}
                </p>
              </>
            ) : (
              <p>Waiting for reviewer response.</p>
            )}
          </div>

          <label>
            Reviewer instructions
            <textarea
              value={reviewText}
              onChange={(event) => setReviewDraft(event.target.value)}
              placeholder="Example: Focus on gaps, unsupported claims, and which answer is most actionable."
            />
          </label>

          <div className="card-actions" style={{ justifyContent: "flex-start" }}>
            <button
              type="button"
              onClick={() =>
                void runAction("reviewer", async () => {
                  await postStage(`/api/runs/${runId}/review`, { reviewInstructions: reviewText });
                  setSynthesisDraft(null);
                })
              }
              disabled={Boolean(activeAction) || isPending || !hasSuccessfulExecutor}
            >
              {reviewAttempts.length ? "Retry reviewer" : "Start reviewer"}
            </button>
            {hasReviewerResult ? (
              <button
                className="secondary"
                type="button"
                onClick={() =>
                  void runAction("synthesis", async () => {
                    await postStage(`/api/runs/${runId}/synthesize`, { synthesisInstructions: synthesisText });
                  })
                }
                disabled={Boolean(activeAction) || isPending}
              >
                Start synthesis
              </button>
            ) : null}
          </div>

          <div className="card stack">
            <h3>Reviewer attempts</h3>
            <AttemptList attempts={reviewAttempts} emptyText="No reviewer attempts yet." />
            {reviewerState.attemptsHasMore ? (
              <button
                className="secondary"
                type="button"
                onClick={() => void loadTab("reviewer", { appendAttempts: true, force: true })}
                disabled={reviewerState.loading || Boolean(activeAction) || isPending}
              >
                Load more attempts
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {activeTab === "synthesis" ? (
        <div className="stack">
          <div className="row" style={{ justifyContent: "flex-start", gap: 12 }}>
            <h2>Synthesis</h2>
            <button
              className="secondary icon-copy-button"
              type="button"
              aria-label="Copy synthesis markdown"
              onClick={() =>
                void copyMarkdown(
                  "synthesis",
                  latestSynthesis ? synthesisMarkdown(latestSynthesis) : "_Waiting for synthesis._",
                )
              }
              disabled={copiedKey === "synthesis"}
            >
              <CopyIcon copied={copiedKey === "synthesis"} />
            </button>
          </div>

          <div className="card stack">
            <h3>Latest synthesis</h3>
            {latestSynthesis ? (
              <>
                <p className="muted provider-line">
                  <ProviderMark provider={latestSynthesis.provider} />
                  {providerDisplayName(latestSynthesis.provider)} · {friendlyModelName(latestSynthesis.provider, latestSynthesis.model)}
                </p>
                <MarkdownContent content={latestSynthesis.content} />
              </>
            ) : (
              <p>Waiting for synthesis output.</p>
            )}
          </div>

          <label>
            Synthesis instructions
            <textarea
              value={synthesisText}
              onChange={(event) => setSynthesisDraft(event.target.value)}
              placeholder="Example: Make the final answer concise, practical, and include a ranked recommendation."
            />
          </label>

          <div className="card-actions" style={{ justifyContent: "flex-start" }}>
            <button
              type="button"
              onClick={() =>
                void runAction("synthesis", async () => {
                  await postStage(`/api/runs/${runId}/synthesize`, { synthesisInstructions: synthesisText });
                })
              }
              disabled={Boolean(activeAction) || isPending || !hasReviewerResult}
            >
              {synthesisAttempts.length ? "Retry synthesis" : "Start synthesis"}
            </button>
          </div>

          <div className="card stack">
            <h3>Synthesis attempts</h3>
            <AttemptList attempts={synthesisAttempts} emptyText="No synthesis attempts yet." />
            {synthesisState.attemptsHasMore ? (
              <button
                className="secondary"
                type="button"
                onClick={() => void loadTab("synthesis", { appendAttempts: true, force: true })}
                disabled={synthesisState.loading || Boolean(activeAction) || isPending}
              >
                Load more attempts
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
