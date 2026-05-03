"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LocalizedDateTime } from "@/components/LocalizedDateTime";
import { friendlyModelName, providerDisplayName } from "@/lib/model-display";
import type { LlmCall, Run, RunStatus } from "@/lib/types";

type RunCall = Pick<LlmCall, "provider" | "model" | "estimated_cost_usd">;

export type RunHistoryItem = Run & {
  councils: { name: string } | null;
  llm_calls: RunCall[];
};

function currency(value: number) {
  if (!value) return "$0.00";
  if (value < 0.01) return `$${value.toFixed(4)}`;
  return `$${value.toFixed(2)}`;
}

function runCost(run: RunHistoryItem) {
  return run.llm_calls.reduce((total, call) => total + Number(call.estimated_cost_usd ?? 0), 0);
}

function runModels(run: RunHistoryItem) {
  return Array.from(new Set(run.llm_calls.map((call) => `${call.provider}/${call.model}`)));
}

function modelTokenLabel(token: string) {
  const [providerRaw, model] = token.split("/");
  const provider = providerRaw as "openai" | "anthropic" | "google";
  return `${providerDisplayName(provider)} · ${friendlyModelName(provider, model)}`;
}

export function RunsHistory({ runs }: { runs: RunHistoryItem[] }) {
  const [query, setQuery] = useState("");
  const [councilId, setCouncilId] = useState("all");
  const [status, setStatus] = useState<RunStatus | "all">("all");
  const [model, setModel] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const councils = useMemo(() => {
    const options = new Map<string, string>();
    runs.forEach((run) => options.set(run.council_id, run.councils?.name ?? "Untitled assembly"));
    return Array.from(options, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [runs]);

  const models = useMemo(() => {
    return Array.from(new Set(runs.flatMap(runModels))).sort();
  }, [runs]);

  const filteredRuns = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59`).getTime() : null;

    return runs.filter((run) => {
      const createdTime = new Date(run.created_at).getTime();
      const searchable = [run.starter_prompt, run.refined_prompt ?? "", run.councils?.name ?? ""]
        .join(" ")
        .toLowerCase();

      if (normalizedQuery && !searchable.includes(normalizedQuery)) return false;
      if (councilId !== "all" && run.council_id !== councilId) return false;
      if (status !== "all" && run.status !== status) return false;
      if (model !== "all" && !runModels(run).includes(model)) return false;
      if (fromTime && createdTime < fromTime) return false;
      if (toTime && createdTime > toTime) return false;
      return true;
    });
  }, [councilId, dateFrom, dateTo, model, query, runs, status]);

  return (
    <section className="panel stack">
      <div className="row">
        <div>
          <h1>Inquiries</h1>
          <p>Search, filter, and reopen previous assembly inquiries.</p>
        </div>
        <div className="card-actions">
          <span className="status">{filteredRuns.length} shown</span>
          <Link className="button" href="/">
            Start inquiry
          </Link>
        </div>
      </div>

      <div className="toolbar">
        <label>
          Search
          <input
            placeholder="Prompt or assembly"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label>
          Assembly
          <select value={councilId} onChange={(event) => setCouncilId(event.target.value)}>
            <option value="all">All assemblies</option>
            {councils.map((council) => (
              <option value={council.id} key={council.id}>
                {council.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select value={status} onChange={(event) => setStatus(event.target.value as RunStatus | "all")}>
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="refining">Refining</option>
            <option value="executing">Executing</option>
            <option value="reviewing">Reviewing</option>
            <option value="synthesizing">Synthesizing</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
        </label>
        <label>
          Model used
          <select value={model} onChange={(event) => setModel(event.target.value)}>
            <option value="all">All models</option>
            {models.map((option) => (
              <option value={option} key={option}>
                {modelTokenLabel(option)}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
        </label>
      </div>

      <div className="table-list">
        <div className="data-row data-heading">
          <span>Inquiry</span>
          <span>Assembly</span>
          <span>Models</span>
          <span>Cost</span>
        </div>
        {filteredRuns.map((run) => {
          const modelsUsed = runModels(run);

          return (
            <Link className="card data-row" href={`/runs/${run.id}`} key={run.id}>
              <div className="stack">
                <div className="row">
                  <strong>{run.starter_prompt.slice(0, 120) || "Untitled inquiry"}</strong>
                  <span className="status">{run.status}</span>
                </div>
                <LocalizedDateTime className="mono" value={run.created_at} />
              </div>
              <p>{run.councils?.name ?? "Untitled assembly"}</p>
              <p>{modelsUsed.length ? modelsUsed.map((token) => modelTokenLabel(token)).join(", ") : "No calls logged"}</p>
              <strong>{currency(runCost(run))}</strong>
            </Link>
          );
        })}
        {!filteredRuns.length ? <p>No inquiries match those filters.</p> : null}
      </div>
    </section>
  );
}
