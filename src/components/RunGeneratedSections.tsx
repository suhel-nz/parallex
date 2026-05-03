"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MarkdownContent } from "@/components/MarkdownContent";
import { ReviewControl, SynthesisControl } from "@/components/RunCheckpointControls";
import type { ModelResponse, Review, RunStatus, Synthesis } from "@/lib/types";

type SectionId = "refined" | "execution" | "review" | "synthesis";

const sectionIds: SectionId[] = ["refined", "execution", "review", "synthesis"];

function statusLabel(available: boolean, count?: number) {
  if (typeof count === "number") return count ? `${count} available` : "waiting";
  return available ? "available" : "waiting";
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

function ExpandableSection({
  available,
  children,
  copiedKey,
  count,
  copyKey,
  copyText,
  id,
  meta,
  onCopy,
  onToggle,
  open,
  title,
}: {
  available: boolean;
  children: React.ReactNode;
  copiedKey: string;
  count?: number;
  copyKey?: string;
  copyText?: string;
  id: SectionId;
  meta?: string;
  onCopy: (key: string, markdown: string) => void;
  onToggle: (id: SectionId, open: boolean) => void;
  open: boolean;
  title: string;
}) {
  const isCopied = copyKey ? copiedKey === copyKey : false;

  return (
    <details
      className="expander"
      id={id === "refined" ? "refined-prompt" : id}
      onToggle={(event) => onToggle(id, event.currentTarget.open)}
      open={open}
    >
      <summary>
        <span className="summary-left">
          <span className="chevron" aria-hidden="true">
            &gt;
          </span>
          <span className="summary-main">
            <span>{title}</span>
            {meta ? <span className="muted summary-meta">{meta}</span> : null}
          </span>
        </span>
        <span className="summary-right">
          {copyKey && copyText ? (
            <button
              className="secondary icon-copy-button"
              type="button"
              aria-label={`Copy ${title} markdown`}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onCopy(copyKey, copyText);
              }}
              disabled={isCopied}
            >
              <CopyIcon copied={isCopied} />
            </button>
          ) : null}
          <span className="status compact-status">{statusLabel(available, count)}</span>
        </span>
      </summary>
      <div className="expander-content">{children}</div>
    </details>
  );
}

export function RunGeneratedSections({
  defaultSynthesisInstructions,
  defaultReviewInstructions,
  modelResponses,
  refinedPromptModel,
  starterPrompt,
  refinedPrompt,
  reviewFailed,
  runStatus,
  reviews,
  runId,
  synthesisFailed,
  syntheses,
}: {
  defaultSynthesisInstructions: string;
  defaultReviewInstructions: string;
  modelResponses: ModelResponse[];
  refinedPromptModel: string;
  starterPrompt: string;
  refinedPrompt: string | null;
  reviewFailed: boolean;
  runStatus: RunStatus;
  reviews: Review[];
  runId: string;
  synthesisFailed: boolean;
  syntheses: Synthesis[];
}) {
  const router = useRouter();
  const [openSections, setOpenSections] = useState<Record<SectionId, boolean>>({
    refined: false,
    execution: false,
    review: false,
    synthesis: false,
  });
  const [retryingResponseId, setRetryingResponseId] = useState<string | null>(null);
  const [retryError, setRetryError] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState("");
  const [copyError, setCopyError] = useState("");

  const allOpen = sectionIds.every((id) => openSections[id]);

  function executorMarkdown(response: ModelResponse, index: number) {
    const parts = [`### Executor #${index + 1} (${response.provider} / ${response.model})`];
    if (response.error_message) parts.push(`> Error: ${response.error_message}`);
    if (response.content?.trim()) parts.push(response.content.trim());
    if (!response.error_message && !response.content?.trim()) parts.push("_Waiting for this executor response._");
    return parts.join("\n\n");
  }

  function reviewMarkdown(review: Review, index: number) {
    const parts = [`### Reviewer #${index + 1} (${review.provider} / ${review.model})`];
    parts.push(review.comparison?.trim() || "_Waiting for reviewer notes._");
    parts.push(`**Recommendation:** ${review.recommendation?.trim() || "_None_"}`);
    return parts.join("\n\n");
  }

  function synthesisMarkdown(synthesis: Synthesis, index: number) {
    const parts = [`### Synthesizer #${index + 1} (${synthesis.provider} / ${synthesis.model})`];
    parts.push(synthesis.content?.trim() || "_Waiting for synthesis._");
    return parts.join("\n\n");
  }

  const executionSectionMarkdown = modelResponses.length
    ? modelResponses.map((response, index) => executorMarkdown(response, index)).join("\n\n")
    : "_Waiting for executor responses._";

  const reviewSectionMarkdown = reviews.length
    ? reviews.map((review, index) => reviewMarkdown(review, index)).join("\n\n")
    : "_Waiting for reviewer notes._";

  const synthesisSectionMarkdown = syntheses.length
    ? syntheses.map((synthesis, index) => synthesisMarkdown(synthesis, index)).join("\n\n")
    : "_Waiting for synthesis._";

  function buildRunMarkdown() {
    const sections = [
      "# Inquiry output",
      "## Original prompt",
      starterPrompt.trim() || "_No original prompt._",
      "## Refined prompt",
      refinedPrompt?.trim() || "_Waiting for refinement._",
      "## Executor responses",
      executionSectionMarkdown,
      "## Reviewer notes",
      reviewSectionMarkdown,
      "## Final synthesis",
      synthesisSectionMarkdown,
    ];

    return sections.join("\n\n");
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

  function setAll(open: boolean) {
    setOpenSections({
      refined: open,
      execution: open,
      review: open,
      synthesis: open,
    });
  }

  function setSection(id: SectionId, open: boolean) {
    setOpenSections((current) => ({ ...current, [id]: open }));
  }

  async function retryExecutor(responseId: string) {
    setRetryingResponseId(responseId);
    setRetryError((current) => ({ ...current, [responseId]: "" }));
    router.refresh();
    try {
      const response = await fetch(`/api/runs/${runId}/executors/${responseId}/retry`, { method: "POST" });
      if (!response.ok) throw new Error((await response.text()) || "Unable to retry executor.");
      router.refresh();
    } catch (error) {
      setRetryError((current) => ({
        ...current,
        [responseId]: error instanceof Error ? error.message : "Unable to retry executor.",
      }));
    } finally {
      setRetryingResponseId(null);
    }
  }

  return (
    <div className="generated-sections">
      <div className="section-toolbar card-actions" style={{ justifyContent: "space-between" }}>
        <button
          className="secondary copy-all-button"
          type="button"
          onClick={() => copyMarkdown("run", buildRunMarkdown())}
          disabled={copiedKey === "run"}
        >
          <span>Copy all</span>
          <CopyIcon copied={copiedKey === "run"} />
        </button>
        <button className="secondary" type="button" onClick={() => setAll(!allOpen)}>
          {allOpen ? "Collapse all" : "Expand all"}
        </button>
      </div>
      {copyError ? <p className="error">{copyError}</p> : null}

      <ExpandableSection
        available={Boolean(refinedPrompt)}
        copiedKey={copiedKey}
        copyKey="refined"
        copyText={refinedPrompt?.trim() || "_Waiting for refinement._"}
        id="refined"
        meta={refinedPromptModel}
        onCopy={(key, markdown) => void copyMarkdown(key, markdown)}
        onToggle={setSection}
        open={openSections.refined}
        title="Refined prompt"
      >
        {refinedPrompt ? <MarkdownContent content={refinedPrompt} /> : <p>Waiting for refinement.</p>}
      </ExpandableSection>

      <ExpandableSection
        available={Boolean(modelResponses.length)}
        copiedKey={copiedKey}
        count={modelResponses.length}
        copyKey="execution"
        copyText={executionSectionMarkdown}
        id="execution"
        onCopy={(key, markdown) => void copyMarkdown(key, markdown)}
        onToggle={setSection}
        open={openSections.execution}
        title="Executor responses"
      >
        <div className="executor-stack">
          {modelResponses.map((response, index) => {
            const copyKey = `executor-${response.id}`;
            const isCopied = copiedKey === copyKey;
            return (
              <details className="executor-expander" key={response.id}>
                <summary>
                  <span className="summary-left">
                    <span className="chevron" aria-hidden="true">
                      &gt;
                    </span>
                    <span className="summary-main">
                      <span className="executor-title">Executor #{index + 1}</span>
                      <span className="muted summary-meta">
                        {response.provider} / {response.model}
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
                        void copyMarkdown(copyKey, executorMarkdown(response, index));
                      }}
                      disabled={isCopied}
                    >
                      <CopyIcon copied={isCopied} />
                    </button>
                    <span className={`status compact-status${response.error_message ? " error" : ""}`}>
                      {response.error_message ? "failed" : response.content ? "available" : "waiting"}
                    </span>
                  </span>
                </summary>
                <div className="executor-content">
                  {response.error_message ? <p className="error">{response.error_message}</p> : null}
                  {retryError[response.id] ? <p className="error">{retryError[response.id]}</p> : null}
                  {response.content ? <MarkdownContent content={response.content} /> : null}
                  {!response.content && !response.error_message ? <p>Waiting for this executor response.</p> : null}
                  {response.error_message ? (
                    <div className="card-actions" style={{ justifyContent: "flex-start" }}>
                      <button
                        className="secondary"
                        type="button"
                        onClick={() => retryExecutor(response.id)}
                        disabled={retryingResponseId !== null}
                      >
                        {retryingResponseId === response.id ? "Retrying executor..." : "Retry executor"}
                      </button>
                      {retryingResponseId === response.id ? (
                        <span className="status-line" aria-live="polite">
                          Model call is running...
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </details>
            );
          })}
          {!modelResponses.length ? <p>Waiting for executor responses.</p> : null}
        </div>
      </ExpandableSection>

      <ReviewControl
        runId={runId}
        status={runStatus}
        defaultInstructions={defaultReviewInstructions}
        reviewFailed={reviewFailed}
      />

      <ExpandableSection
        available={Boolean(reviews.length)}
        copiedKey={copiedKey}
        copyKey="review"
        copyText={reviewSectionMarkdown}
        id="review"
        onCopy={(key, markdown) => void copyMarkdown(key, markdown)}
        onToggle={setSection}
        open={openSections.review}
        title="Reviewer notes"
      >
        <div className="executor-stack">
          {reviews.map((review, index) => {
            const copyKey = `review-${review.id}`;
            const isCopied = copiedKey === copyKey;
            return (
              <details className="executor-expander" key={review.id}>
                <summary>
                  <span className="summary-left">
                    <span className="chevron" aria-hidden="true">
                      &gt;
                    </span>
                    <span className="summary-main">
                      <span className="executor-title">Reviewer #{index + 1}</span>
                      <span className="muted summary-meta">
                        {review.provider} / {review.model}
                      </span>
                    </span>
                  </span>
                  <span className="summary-right">
                    <button
                      className="secondary icon-copy-button"
                      type="button"
                      aria-label={`Copy reviewer note ${index + 1} markdown`}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        void copyMarkdown(copyKey, reviewMarkdown(review, index));
                      }}
                      disabled={isCopied}
                    >
                      <CopyIcon copied={isCopied} />
                    </button>
                    <span className="status compact-status">{review.comparison?.trim() ? "available" : "waiting"}</span>
                  </span>
                </summary>
                <div className="executor-content">
                  <MarkdownContent content={review.comparison} />
                  <p>
                    <strong>Recommendation:</strong> {review.recommendation}
                  </p>
                </div>
              </details>
            );
          })}
          {!reviews.length ? <p>Waiting for reviewer notes.</p> : null}
        </div>
      </ExpandableSection>

      <SynthesisControl
        runId={runId}
        status={runStatus}
        defaultInstructions={defaultSynthesisInstructions}
        synthesisFailed={synthesisFailed}
      />

      <ExpandableSection
        available={Boolean(syntheses.length)}
        copiedKey={copiedKey}
        copyKey="synthesis"
        copyText={synthesisSectionMarkdown}
        id="synthesis"
        onCopy={(key, markdown) => void copyMarkdown(key, markdown)}
        onToggle={setSection}
        open={openSections.synthesis}
        title="Final synthesis"
      >
        <div className="executor-stack">
          {syntheses.map((synthesis, index) => {
            const copyKey = `synthesis-${synthesis.id}`;
            const isCopied = copiedKey === copyKey;
            return (
              <details className="executor-expander" key={synthesis.id}>
                <summary>
                  <span className="summary-left">
                    <span className="chevron" aria-hidden="true">
                      &gt;
                    </span>
                    <span className="summary-main">
                      <span className="executor-title">Synthesizer #{index + 1}</span>
                      <span className="muted summary-meta">
                        {synthesis.provider} / {synthesis.model}
                      </span>
                    </span>
                  </span>
                  <span className="summary-right">
                    <button
                      className="secondary icon-copy-button"
                      type="button"
                      aria-label={`Copy synthesis ${index + 1} markdown`}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        void copyMarkdown(copyKey, synthesisMarkdown(synthesis, index));
                      }}
                      disabled={isCopied}
                    >
                      <CopyIcon copied={isCopied} />
                    </button>
                    <span className="status compact-status">{synthesis.content?.trim() ? "available" : "waiting"}</span>
                  </span>
                </summary>
                <div className="executor-content">
                  <MarkdownContent content={synthesis.content} />
                </div>
              </details>
            );
          })}
          {!syntheses.length ? <p>Waiting for synthesis.</p> : null}
        </div>
      </ExpandableSection>
    </div>
  );
}
