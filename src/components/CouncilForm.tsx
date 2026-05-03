import { saveCouncil } from "@/app/actions";
import { ModelPicker } from "@/components/ModelPicker";
import { defaultCouncilDescription, defaultCouncilMembers } from "@/lib/default-council";
import type { Council, CouncilMember, Provider } from "@/lib/types";

const slots = [
  { key: "refiner", title: "Prompt refiner", role: "refiner" },
  { key: "executor_0", title: "Executor 1", role: "executor" },
  { key: "executor_1", title: "Executor 2", role: "executor" },
  { key: "executor_2", title: "Executor 3", role: "executor" },
  { key: "reviewer", title: "Reviewer", role: "reviewer" },
  { key: "synthesizer", title: "Synthesizer", role: "synthesizer" },
] as const;

const defaults = {
  refiner: defaultCouncilMembers[0],
  executor_0: defaultCouncilMembers[1],
  executor_1: defaultCouncilMembers[2],
  executor_2: defaultCouncilMembers[3],
  reviewer: defaultCouncilMembers[4],
  synthesizer: defaultCouncilMembers[5],
} satisfies Record<(typeof slots)[number]["key"], { provider: Provider; model: string; instructions: string }>;

type CouncilWithMembers = Council & { council_members: CouncilMember[] };

function memberFor(council: CouncilWithMembers | null, role: string, index = 0) {
  const members = council?.council_members.filter((member) => member.role === role) ?? [];
  return members[index];
}

export function CouncilForm({ council }: { council: CouncilWithMembers | null }) {
  return (
    <form action={saveCouncil} className="panel stack">
      <div className="row">
        <div>
          <h2>{council ? "Edit assembly" : "Create assembly"}</h2>
          <p>Configure the deterministic roles used by each inquiry.</p>
        </div>
        <button type="submit">Save assembly</button>
      </div>

      {council ? <input type="hidden" name="id" value={council.id} /> : null}

      <label>
        Name
        <input name="name" defaultValue={council?.name ?? "General assembly"} required />
      </label>

      <label>
        Description
        <input
          name="description"
          defaultValue={
            council?.description ??
            defaultCouncilDescription
          }
        />
      </label>

      <div className="row" style={{ justifyContent: "flex-start" }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            name="refinement_enabled"
            type="checkbox"
            defaultChecked={council?.refinement_enabled ?? true}
            style={{ width: "auto" }}
          />
          Refinement
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            name="review_enabled"
            type="checkbox"
            defaultChecked={council?.review_enabled ?? true}
            style={{ width: "auto" }}
          />
          Review
        </label>
      </div>

      <div className="list">
        {slots.map((slot, index) => {
          const member =
            slot.role === "executor"
              ? memberFor(council, slot.role, index - 1)
              : memberFor(council, slot.role);
          const fallback = defaults[slot.key];
          const selectedProvider = member?.provider ?? fallback.provider;
          const selectedModel = member?.model ?? fallback.model;

          return (
            <section className="card stack" key={slot.key}>
              <div className="row">
                <h3>{slot.title}</h3>
                <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    name={`${slot.key}_enabled`}
                    type="checkbox"
                    defaultChecked={member?.enabled ?? true}
                    style={{ width: "auto" }}
                  />
                  Enabled
                </label>
              </div>
              <ModelPicker
                key={`${slot.key}-${selectedProvider}-${selectedModel}`}
                fieldPrefix={slot.key}
                provider={selectedProvider}
                model={selectedModel}
              />
              <label>
                Instructions
                <textarea
                  name={`${slot.key}_instructions`}
                  defaultValue={member?.instructions ?? fallback.instructions}
                />
              </label>
            </section>
          );
        })}
      </div>
    </form>
  );
}
