import Link from "next/link";
import { createDefaultCouncil } from "@/app/actions";
import { AppShell } from "@/components/AppShell";
import { LocalizedDateTime } from "@/components/LocalizedDateTime";
import { RunLauncher } from "@/components/RunLauncher";
import { requireUser } from "@/lib/auth";
import type { Council, CouncilMember, Run } from "@/lib/types";

export const dynamic = "force-dynamic";

type CouncilWithMembers = Council & { council_members: CouncilMember[] };

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ council?: string }>;
}) {
  const { council: selectedCouncilId } = await searchParams;
  const { supabase, user } = await requireUser();

  const { data: councils = [] } = await supabase
    .from("councils")
    .select("*, council_members(*)")
    .order("created_at", { ascending: false });

  const { data: runs = [] } = await supabase
    .from("runs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(8);

  const typedCouncils = (councils ?? []) as CouncilWithMembers[];
  const typedRuns = (runs ?? []) as Run[];
  const activeCouncil =
    typedCouncils.find((council) => council.id === selectedCouncilId) ?? typedCouncils[0] ?? null;

  return (
    <AppShell active="new-run" userEmail={user.email}>
      <div className="stack">
        {typedCouncils.length ? (
          <RunLauncher councils={typedCouncils} initialCouncilId={activeCouncil?.id} />
        ) : (
          <section className="panel stack">
            <h2>No assemblies yet</h2>
            <p>Create a generic multi-provider assembly to start inquiries.</p>
            <div className="card-actions" style={{ justifyContent: "flex-start" }}>
              <form action={createDefaultCouncil}>
                <button type="submit">Create default assembly</button>
              </form>
              <Link className="button secondary" href="/councils/new">
                Create custom assembly
              </Link>
            </div>
          </section>
        )}

        <section className="panel stack">
          <div className="row">
            <div>
              <h2>Recent inquiries</h2>
              <p>Reload any completed or in-progress inquiry without starting it again.</p>
            </div>
            <Link className="button secondary" href="/runs">
              View all
            </Link>
          </div>
          <div className="list">
            {typedRuns.map((run) => (
              <Link className="card" href={`/runs/${run.id}`} key={run.id}>
                <div className="row">
                  <strong>{run.starter_prompt.slice(0, 100) || "Untitled inquiry"}</strong>
                  <span className="status">{run.status}</span>
                </div>
                <LocalizedDateTime className="mono" value={run.created_at} />
              </Link>
            ))}
            {!typedRuns.length ? <p>No inquiries yet.</p> : null}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
