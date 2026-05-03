"use client";

import Link from "next/link";
import { useState } from "react";
import { CouncilForm } from "@/components/CouncilForm";
import { ProviderMark } from "@/components/ProviderMark";
import { friendlyModelName, providerDisplayName } from "@/lib/model-display";
import type { Council, CouncilMember } from "@/lib/types";

type CouncilWithMembers = Council & { council_members: CouncilMember[] };

const roleOrder = ["refiner", "executor", "reviewer", "synthesizer"] as const;

function roleTitle(role: string) {
  return role === "refiner"
    ? "Prompt refiner"
    : role.charAt(0).toUpperCase() + role.slice(1);
}

function groupedMembers(council: CouncilWithMembers) {
  return roleOrder.flatMap((role) => {
    const members = council.council_members.filter((member) => member.role === role);
    return members.map((member, index) => ({
      ...member,
      title: role === "executor" ? `Executor ${index + 1}` : roleTitle(role),
    }));
  });
}

export function CouncilDetail({ council }: { council: CouncilWithMembers }) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <div className="stack">
        <div className="row">
          <Link className="button secondary" href="/councils">
            Assemblies
          </Link>
          <button className="secondary" onClick={() => setEditing(false)} type="button">
            Cancel
          </button>
        </div>
        <CouncilForm council={council} />
      </div>
    );
  }

  return (
    <section className="panel stack">
      <div className="row">
        <div>
          <h1>{council.name}</h1>
          <p>{council.description || "No description yet."}</p>
        </div>
        <div className="card-actions">
          <Link className="button secondary" href="/councils">
            Assemblies
          </Link>
          <Link className="button secondary" href={`/?council=${council.id}`}>
            Start inquiry
          </Link>
          <button type="button" onClick={() => setEditing(true)}>
            Edit
          </button>
        </div>
      </div>

      <div className="meta-line">
        <span className="status">{council.refinement_enabled ? "Refinement on" : "Refinement off"}</span>
        <span className="status">{council.review_enabled ? "Review on" : "Review off"}</span>
        <span className="status">{council.council_members.length} members</span>
      </div>

      <div className="list">
        {groupedMembers(council).map((member) => (
          <article className="card stack" key={member.id}>
            <div className="row">
              <div>
                <h2>{member.title}</h2>
                <p className="provider-line">
                  <ProviderMark provider={member.provider} />
                  {providerDisplayName(member.provider)} · {friendlyModelName(member.provider, member.model)}
                </p>
              </div>
              <span className="status">{member.enabled ? "Enabled" : "Disabled"}</span>
            </div>
            <p className="prewrap">{member.instructions || "No instructions configured."}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
