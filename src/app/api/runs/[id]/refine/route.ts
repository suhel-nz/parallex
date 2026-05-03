import { createClient } from "@/lib/supabase/server";
import { closeStream, enqueueEvent, loadRunCouncil, runRefinement, updateRun } from "@/lib/workflow";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return new Response("Authentication required.", { status: 401 });

  const { run, council, members } = await loadRunCouncil(supabase, id, user.id);
  await supabase.from("runs").update({ error_message: null }).eq("id", id);
  await supabase.from("model_responses").delete().eq("run_id", id);
  await supabase.from("reviews").delete().eq("run_id", id);
  await supabase.from("syntheses").delete().eq("run_id", id);
  await supabase
    .from("run_stages")
    .update({ status: "pending", error_message: null, started_at: null, completed_at: null })
    .eq("run_id", id);

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      runRefinement({
        supabase,
        userId: user.id,
        runId: id,
        council,
        members,
        starterPrompt: run.starter_prompt,
        controller,
      })
        .then(() => enqueueEvent(controller, { type: "checkpoint", runId: id, status: "awaiting_refinement" }))
        .catch(async (error) => {
          const message = error instanceof Error ? error.message : "Refinement failed.";
          await updateRun(supabase, id, "awaiting_refinement", message);
          enqueueEvent(controller, { type: "error", runId: id, message });
        })
        .finally(() => closeStream(controller));
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
