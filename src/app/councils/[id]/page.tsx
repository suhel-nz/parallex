import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { CouncilDetail } from "@/components/CouncilDetail";
import { requireUser } from "@/lib/auth";
import type { Council, CouncilMember } from "@/lib/types";

export const dynamic = "force-dynamic";

type CouncilWithMembers = Council & { council_members: CouncilMember[] };

export default async function CouncilDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser();

  const { data } = await supabase
    .from("councils")
    .select("*, council_members(*)")
    .eq("id", id)
    .single();

  if (!data) notFound();

  return (
    <AppShell active="councils" userEmail={user.email}>
      <CouncilDetail council={data as CouncilWithMembers} />
    </AppShell>
  );
}
