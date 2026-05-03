import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { CopyMarkdownButton } from "@/components/CopyMarkdownButton";
import { MarkdownContent } from "@/components/MarkdownContent";
import { RunStageTabs } from "@/components/RunStageTabs";
import { requireUser } from "@/lib/auth";
import type { LlmCall, Run, RunStage } from "@/lib/types";

export const dynamic = "force-dynamic";

const stageLabels: Record<string, string> = {
  refinement: "Refinement",
  execution: "Execution",
  review: "Reviewer",
  synthesis: "Synthesis",
};

const stageOrder: Record<RunStage["stage"], number> = {
  refinement: 0,
  execution: 1,
  review: 2,
  synthesis: 3,
};

function runStatusSymbol(status: string) {
  if (status === "completed") return "✓";
  if (status === "failed") return "!";
  if (["refining", "executing", "reviewing", "synthesizing"].includes(status)) return "…";
  return "○";
}

function runStatusStage(status: string) {
  if (status === "completed") return "completed";
  if (status === "failed") return "failed";
  if (["refining", "executing", "reviewing", "synthesizing"].includes(status)) return "running";
  return "pending";
}

function stageSymbol(status: RunStage["status"]) {
  if (status === "completed") return "✓";
  if (status === "running") return "…";
  if (status === "failed") return "!";
  return "○";
}

export default async function RunDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser();

  const { data } = await supabase
    .from("runs")
    .select("id, starter_prompt, refined_prompt, review_instructions, synthesis_instructions, status, error_message, updated_at, run_stages(*)")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!data) notFound();
  const run = data as Pick<
    Run,
    | "id"
    | "starter_prompt"
    | "refined_prompt"
    | "review_instructions"
    | "synthesis_instructions"
    | "status"
    | "error_message"
    | "updated_at"
  > & { run_stages: RunStage[] };
  const { data: refinerCalls = [] } = await supabase
    .from("llm_calls")
    .select("provider, model")
    .eq("run_id", id)
    .eq("role", "refiner")
    .order("created_at", { ascending: false })
    .limit(1);
  const latestRefinerCall = (refinerCalls as Pick<LlmCall, "provider" | "model">[])[0];
  const isActive = ["refining", "executing", "reviewing", "synthesizing"].includes(run.status);
  const orderedStages = [...run.run_stages].sort((a, b) => {
    const delta = stageOrder[a.stage] - stageOrder[b.stage];
    if (delta !== 0) return delta;
    return a.id.localeCompare(b.id);
  });

  return (
    <AppShell active="runs" userEmail={user.email}>
      <section className="panel stack" id="top">
        <div className="row">
          <div>
            <h1>Inquiry detail</h1>
            <p className="mono">{run.id}</p>
          </div>
          <div className="card-actions">
            <CopyMarkdownButton label="Copy all" fetchUrl={`/api/runs/${run.id}/markdown`} />
            <Link className="button secondary" href="/runs">
              All inquiries
            </Link>
          </div>
        </div>
        {run.error_message ? <p className="error">{run.error_message}</p> : null}
        <details className="expander" open>
          <summary>
            <span className="summary-left">
              <span className="chevron" aria-hidden="true">
                &gt;
              </span>
              <span className="summary-main">
                <span>Starter prompt</span>
              </span>
            </span>
          </summary>
          <div className="expander-content">
            <MarkdownContent content={run.starter_prompt} />
          </div>
        </details>
      </section>

      <section className="panel stack" id="progress" style={{ marginTop: 18 }}>
        <h2>Progress</h2>
        <div className="progress-line" aria-label="Inquiry progress">
          {orderedStages.map((stage) => (
            <div className="progress-step" data-status={stage.status} key={stage.id}>
              <span className="progress-icon" aria-hidden="true">
                {stageSymbol(stage.status)}
              </span>
              <span className="progress-label">
                {stageLabels[stage.stage] ?? stage.stage}
              </span>
            </div>
          ))}
          <div className="progress-step" data-status={runStatusStage(run.status)}>
            <span className="progress-icon" aria-hidden="true">
              {runStatusSymbol(run.status)}
            </span>
            <span className="progress-label">Overall</span>
          </div>
        </div>
        {run.run_stages.some((stage) => stage.error_message) ? (
          <div className="list">
            {run.run_stages
              .filter((stage) => stage.error_message)
              .map((stage) => (
                <p className="error" key={stage.id}>
                  {stageLabels[stage.stage] ?? stage.stage}: {stage.error_message}
                </p>
              ))}
          </div>
        ) : null}
      </section>

      <RunStageTabs
        runId={run.id}
        refinedPrompt={run.refined_prompt}
        refinedPromptProvider={latestRefinerCall?.provider ?? null}
        refinedPromptModelId={latestRefinerCall?.model ?? null}
        reviewInstructions={run.review_instructions || ""}
        synthesisInstructions={run.synthesis_instructions || ""}
        autoRefreshEnabled={isActive}
        runUpdatedAt={run.updated_at}
      />
    </AppShell>
  );
}
