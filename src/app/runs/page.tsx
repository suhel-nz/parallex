import { AppShell } from "@/components/AppShell";
import { RunsHistory, type RunHistoryItem } from "@/components/RunsHistory";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RunsPage() {
  const { supabase, user } = await requireUser();
  const { data = [] } = await supabase
    .from("runs")
    .select("*, councils(name), llm_calls(provider, model, estimated_cost_usd)")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <AppShell active="runs" userEmail={user.email}>
      <RunsHistory runs={(data ?? []) as RunHistoryItem[]} />
    </AppShell>
  );
}
