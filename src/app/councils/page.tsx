import { AppShell } from "@/components/AppShell";
import { CouncilsList, type CouncilListItem } from "@/components/CouncilsList";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function CouncilsPage() {
  const { supabase, user } = await requireUser();
  const { data = [] } = await supabase
    .from("councils")
    .select("*, council_members(*), runs(created_at)")
    .order("created_at", { ascending: false });

  return (
    <AppShell active="councils" userEmail={user.email}>
      <CouncilsList councils={(data ?? []) as CouncilListItem[]} />
    </AppShell>
  );
}
