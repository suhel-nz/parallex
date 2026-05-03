import { AppShell } from "@/components/AppShell";
import { LocalizedDateTime } from "@/components/LocalizedDateTime";
import { ProviderMark } from "@/components/ProviderMark";
import { requireUser } from "@/lib/auth";
import { friendlyModelName, providerDisplayName } from "@/lib/model-display";
import type { LlmCall, Provider } from "@/lib/types";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

function currency(value: number) {
  if (!value) return "$0.00";
  if (value < 0.01) return `$${value.toFixed(4)}`;
  return `$${value.toFixed(2)}`;
}

function avgCost(totalSpend: number, totalCalls: number) {
  if (!totalCalls) return "$0.00";
  return currency(totalSpend / totalCalls);
}

function formatMedianLatency(value: number | null) {
  if (value === null || Number.isNaN(value)) return "n/a";
  return `${(value / 1000).toFixed(2)} s`;
}

function formatLatencySeconds(value: number | null) {
  if (value === null || Number.isNaN(value)) return "n/a";
  return `${(value / 1000).toFixed(2)} s`;
}

type UsageOverview = {
  total_calls: number;
  total_spend: string | number;
};

type UsageByProviderModel = {
  provider: Provider;
  model: string;
  calls: number;
  spend: string | number;
  median_latency_ms: number | null;
};

export default async function UsagePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const parsedPage = Number(pageParam ?? "1");
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const { supabase, user } = await requireUser();
  const [{ data = [], count = 0 }, { data: overviewRows = [] }, { data: byModelRows = [] }] = await Promise.all([
    supabase
      .from("llm_calls")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to),
    supabase.rpc("usage_overview", { p_user_id: user.id }),
    supabase.rpc("usage_by_provider_model", { p_user_id: user.id }),
  ]);

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const calls = (data ?? []) as LlmCall[];
  const overview = (overviewRows?.[0] ?? { total_calls: 0, total_spend: 0 }) as UsageOverview;
  const byModel = (byModelRows ?? []) as UsageByProviderModel[];
  const totalSpend = Number(overview.total_spend ?? 0);
  const totalCalls = Number(overview.total_calls ?? 0);

  return (
    <AppShell active="usage" userEmail={user.email}>
      <section className="panel stack">
        <div>
          <h1>Usage</h1>
          <p>Provider calls in reverse chronological order.</p>
        </div>

        <div className="toolbar">
          <article className="card stack">
            <h3>Total calls</h3>
            <p className="mono">{overview.total_calls.toLocaleString()}</p>
          </article>
          <article className="card stack">
            <h3>Total spend</h3>
            <p className="mono">{currency(totalSpend)}</p>
          </article>
          <article className="card stack">
            <h3>Avg cost/call</h3>
            <p className="mono">{avgCost(totalSpend, totalCalls)}</p>
          </article>
        </div>

        <div className="table-list">
          <h2>By provider/model</h2>
          {byModel.length ? (
            <div className="usage-model-table-wrap">
              <table className="usage-model-table">
                <thead>
                  <tr>
                    <th>Provider/model</th>
                    <th>Median latency</th>
                    <th>Calls</th>
                    <th>Spend</th>
                    <th>Avg cost/call</th>
                  </tr>
                </thead>
                <tbody>
                  {byModel.map((row) => (
                    <tr key={`${row.provider}-${row.model}`}>
                      <td>
                        <strong className="provider-line usage-model-provider">
                          <ProviderMark provider={row.provider} />
                          <span className="usage-model-provider-text">
                            {providerDisplayName(row.provider)} · {friendlyModelName(row.provider, row.model)}
                          </span>
                        </strong>
                      </td>
                      <td className="mono" data-label="Median latency">
                        {formatMedianLatency(row.median_latency_ms)}
                      </td>
                      <td className="mono" data-label="Calls">
                        {row.calls.toLocaleString()}
                      </td>
                      <td className="mono" data-label="Spend">
                        {currency(Number(row.spend ?? 0))}
                      </td>
                      <td className="mono" data-label="Avg cost/call">
                        {avgCost(Number(row.spend ?? 0), row.calls)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No model usage stats yet.</p>
          )}
        </div>

        <div className="row">
          <h2>Call log</h2>
          <div className="card-actions row">
            <span className="mono">
              Page {page} of {totalPages}
            </span>
            {page > 1 ? (
              <a className="button secondary" href={`/usage?page=${page - 1}`}>
                Previous
              </a>
            ) : null}
            {page < totalPages ? (
              <a className="button secondary" href={`/usage?page=${page + 1}`}>
                Next
              </a>
            ) : null}
          </div>
        </div>

        <div className="list">
          {calls.map((call) => (
            <article className="card stack" key={call.id}>
              <div className="row">
                <strong className="provider-line">
                  <ProviderMark provider={call.provider} />
                  {providerDisplayName(call.provider)} · {friendlyModelName(call.provider, call.model)}
                </strong>
                <span className="status">{call.role}</span>
              </div>
              <p>
                Input {call.input_tokens ?? "n/a"} / Output {call.output_tokens ?? "n/a"} /
                Reasoning {call.reasoning_tokens ?? "n/a"} / Cost{" "}
                {call.estimated_cost_usd === null ? "n/a" : `$${call.estimated_cost_usd}`}
              </p>
              <p>Latency {formatLatencySeconds(call.latency_ms)}</p>
              {call.error_message ? <p className="error">{call.error_message}</p> : null}
              <LocalizedDateTime className="mono" value={call.created_at} />
            </article>
          ))}
          {!calls.length ? <p>No model calls logged yet.</p> : null}
        </div>
      </section>
    </AppShell>
  );
}
