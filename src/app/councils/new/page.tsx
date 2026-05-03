import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { CouncilForm } from "@/components/CouncilForm";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function NewCouncilPage() {
  const { user } = await requireUser();

  return (
    <AppShell active="councils" userEmail={user.email}>
      <div className="stack">
        <div className="row">
          <div>
            <h1>New assembly</h1>
            <p>Create a reusable model assembly for future inquiries.</p>
          </div>
          <Link className="button secondary" href="/councils">
            Assemblies
          </Link>
        </div>
        <CouncilForm council={null} />
      </div>
    </AppShell>
  );
}
