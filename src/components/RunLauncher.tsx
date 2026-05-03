"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Council, CouncilMember } from "@/lib/types";

type CouncilWithMembers = Council & { council_members: CouncilMember[] };

export function RunLauncher({
  councils,
  initialCouncilId,
}: {
  councils: CouncilWithMembers[];
  initialCouncilId?: string;
}) {
  const router = useRouter();
  const [councilId, setCouncilId] = useState(initialCouncilId ?? councils[0]?.id ?? "");
  const [starterPrompt, setStarterPrompt] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const selectedCouncil = useMemo(
    () => councils.find((council) => council.id === councilId),
    [councilId, councils],
  );
  const hasExecutor = selectedCouncil?.council_members.some(
    (member) => member.role === "executor" && member.enabled,
  );
  const hasSynthesizer = selectedCouncil?.council_members.some(
    (member) => member.role === "synthesizer" && member.enabled,
  );
  const canLaunch = Boolean(councilId && starterPrompt.trim() && hasExecutor && hasSynthesizer);

  async function launchRun() {
    setError("");

    const response = await fetch("/api/workflow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ councilId, starterPrompt }),
    });

    if (!response.ok || !response.body) {
      const message = await response.text();
      setError(message || "Unable to start inquiry.");
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let navigated = false;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line) as { type?: string; runId?: string; message?: string };
        if (event.type === "run-created" && event.runId && !navigated) {
          navigated = true;
          startTransition(() => router.push(`/runs/${event.runId}`));
        }
        if (event.type === "error") {
          setError(event.message ?? "The workflow failed.");
        }
      }
    }
  }

  return (
    <section className="panel stack">
      <div>
        <h2>New inquiry</h2>
        <p>Start a staged prompt refinement, execution, review, and synthesis workflow.</p>
      </div>
      <label>
        Assembly
        <select value={councilId} onChange={(event) => setCouncilId(event.target.value)}>
          {councils.map((council) => (
            <option value={council.id} key={council.id}>
              {council.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Starter prompt
        <textarea value={starterPrompt} onChange={(event) => setStarterPrompt(event.target.value)} />
      </label>
      {!hasExecutor || !hasSynthesizer ? (
        <p className="error">The selected assembly needs at least one executor and one synthesizer.</p>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
      <button type="button" onClick={launchRun} disabled={!canLaunch || isPending}>
        {isPending ? "Opening inquiry..." : "Start inquiry"}
      </button>
    </section>
  );
}
