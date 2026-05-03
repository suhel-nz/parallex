import { executeRequestSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { closeStream, enqueueEvent, loadRunCouncil, runExecution, updateRun } from "@/lib/workflow";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return new Response("Authentication required.", { status: 401 });

  const parsed = executeRequestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }

  const { council, members } = await loadRunCouncil(supabase, id, user.id);
  const refinedPrompt = parsed.data.refinedPrompt;
  await supabase
    .from("runs")
    .update({
      refined_prompt: refinedPrompt,
      refined_prompt_approved_at: new Date().toISOString(),
      review_instructions: "",
      synthesis_instructions: "",
    })
    .eq("id", id);

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      enqueueEvent(controller, { type: "stage", runId: id, stage: "execution", status: "queued" });
      runExecution({
        supabase,
        userId: user.id,
        runId: id,
        members,
        refinedPrompt,
        controller,
      })
        .then(() => enqueueEvent(controller, { type: "checkpoint", runId: id, status: "awaiting_review" }))
        .catch(async (error) => {
          const message = error instanceof Error ? error.message : "Execution failed.";
          await updateRun(supabase, id, "failed", message);
          enqueueEvent(controller, { type: "error", runId: id, message });
        })
        .finally(() => closeStream(controller));
    },
  });

  void council;

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
