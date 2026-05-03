"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { defaultCouncilDescription, defaultCouncilMembers } from "@/lib/default-council";
import { providerForModel, resolveModelId } from "@/lib/model-catalog";
import type { CouncilRole, Provider } from "@/lib/types";

const memberSlots = [
  "refiner",
  "executor_0",
  "executor_1",
  "executor_2",
  "reviewer",
  "synthesizer",
] as const;

const slotRole: Record<(typeof memberSlots)[number], CouncilRole> = {
  refiner: "refiner",
  executor_0: "executor",
  executor_1: "executor",
  executor_2: "executor",
  reviewer: "reviewer",
  synthesizer: "synthesizer",
};

export async function createDefaultCouncil() {
  const { supabase, user } = await requireUser();

  const { data: council, error } = await supabase
    .from("councils")
    .insert({
      user_id: user.id,
      name: "General assembly",
      description: defaultCouncilDescription,
      refinement_enabled: true,
      review_enabled: true,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  const { error: memberError } = await supabase.from("council_members").insert(
    defaultCouncilMembers.map((member) => ({
      ...member,
      council_id: council.id,
      user_id: user.id,
    })),
  );

  if (memberError) throw new Error(memberError.message);
  revalidatePath("/");
  redirect(`/councils/${council.id}`);
}

export async function saveCouncil(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "Untitled assembly").trim();
  const description = String(formData.get("description") || "").trim();

  const payload = {
    user_id: user.id,
    name: name || "Untitled assembly",
    description,
    refinement_enabled: formData.get("refinement_enabled") === "on",
    review_enabled: formData.get("review_enabled") === "on",
  };

  const { data: council, error } = id
    ? await supabase.from("councils").update(payload).eq("id", id).select("id").single()
    : await supabase.from("councils").insert(payload).select("id").single();

  if (error) throw new Error(error.message);

  const members = memberSlots.map((slot) => {
    const submittedProvider = String(formData.get(`${slot}_provider`) || "openai") as Provider;
    const submittedModel = String(formData.get(`${slot}_model`) || "").trim();
    const provider = providerForModel(submittedModel) ?? submittedProvider;

    return {
      council_id: council.id,
      user_id: user.id,
      role: slotRole[slot],
      provider,
      model: resolveModelId(provider, submittedModel),
      instructions: String(formData.get(`${slot}_instructions`) || "").trim(),
      enabled: formData.get(`${slot}_enabled`) === "on",
    };
  });

  if (id) {
    const { error: deleteError } = await supabase
      .from("council_members")
      .delete()
      .eq("council_id", council.id);
    if (deleteError) throw new Error(deleteError.message);
  }

  const { error: insertError } = await supabase.from("council_members").insert(members);
  if (insertError) throw new Error(insertError.message);

  revalidatePath("/");
  revalidatePath("/councils");
  revalidatePath(`/councils/${council.id}`);
  redirect(`/councils/${council.id}`);
}
