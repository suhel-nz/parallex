"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LocalizedDateTime } from "@/components/LocalizedDateTime";
import type { Council, CouncilMember, Run } from "@/lib/types";

type CouncilRun = Pick<Run, "created_at">;

export type CouncilListItem = Council & {
  council_members: CouncilMember[];
  runs: CouncilRun[];
};

function lastUsed(council: CouncilListItem) {
  return council.runs.reduce<string | null>((latest, run) => {
    if (!latest) return run.created_at;
    return new Date(run.created_at) > new Date(latest) ? run.created_at : latest;
  }, null);
}

function enabledRoles(council: CouncilListItem) {
  return Array.from(new Set(council.council_members.filter((member) => member.enabled).map((member) => member.role)));
}

export function CouncilsList({ councils }: { councils: CouncilListItem[] }) {
  const [sort, setSort] = useState<"created" | "last-used">("created");
  const [query, setQuery] = useState("");

  const filteredCouncils = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const items = councils.filter((council) => {
      const searchable = [council.name, council.description ?? ""].join(" ").toLowerCase();
      return !normalizedQuery || searchable.includes(normalizedQuery);
    });

    return items.sort((a, b) => {
      if (sort === "last-used") {
        return new Date(lastUsed(b) ?? 0).getTime() - new Date(lastUsed(a) ?? 0).getTime();
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [councils, query, sort]);

  return (
    <section className="panel stack">
      <div className="row">
        <div>
          <h1>Assemblies</h1>
          <p>Manage saved model assemblies and see which ones are active in practice.</p>
        </div>
        <div className="card-actions">
          <span className="status">{filteredCouncils.length} shown</span>
          <Link className="button" href="/councils/new">
            New assembly
          </Link>
        </div>
      </div>

      <div className="toolbar">
        <label>
          Search
          <input
            placeholder="Assembly name or description"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label>
          Sort
          <select value={sort} onChange={(event) => setSort(event.target.value as "created" | "last-used")}>
            <option value="created">Created date</option>
            <option value="last-used">Last used</option>
          </select>
        </label>
      </div>

      <div className="table-list">
        <div className="data-row compact data-heading">
          <span>Assembly</span>
          <span>Roles</span>
          <span>Dates</span>
          <span>Actions</span>
        </div>
        {filteredCouncils.map((council) => {
          const roles = enabledRoles(council);
          const usedAt = lastUsed(council);

          return (
            <Link className="card data-row compact" href={`/councils/${council.id}`} key={council.id}>
              <div className="stack">
                <strong>{council.name}</strong>
                <p>{council.description || "No description yet."}</p>
                <p className="mono">{council.council_members.length} configured members</p>
              </div>
              <div className="meta-line">
                {roles.map((role) => (
                  <span className="status" key={role}>
                    {role}
                  </span>
                ))}
                {!roles.length ? <span className="status">No enabled roles</span> : null}
              </div>
              <div className="stack">
                <p className="mono">
                  Created <LocalizedDateTime value={council.created_at} />
                </p>
                <p className="mono">
                  Last used {usedAt ? <LocalizedDateTime value={usedAt} /> : "Never"}
                </p>
              </div>
              <div className="card-actions">
                <span className="button secondary">Open</span>
              </div>
            </Link>
          );
        })}
        {!filteredCouncils.length ? <p>No assemblies match that search.</p> : null}
      </div>
    </section>
  );
}
