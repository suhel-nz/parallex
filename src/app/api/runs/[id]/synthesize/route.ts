import { synthesisRequestSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { closeStream, enqueueEvent, loadRunCouncil, runSynthesis, updateRun } from "@/lib/workflow";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return new Response("Authentication required.", { status: 401 });

  const parsed = synthesisRequestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }

  const { run, members } = await loadRunCouncil(supabase, id, user.id);
  const refinedPrompt = run.refined_prompt;
  if (!refinedPrompt) return new Response("Refined prompt is required before synthesis.", { status: 400 });

  await supabase
    .from("runs")
    .update({ synthesis_instructions: parsed.data.synthesisInstructions })
    .eq("id", id);

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      runSynthesis({
        supabase,
        userId: user.id,
        runId: id,
        members,
        refinedPrompt,
        synthesisInstructions: parsed.data.synthesisInstructions,
        controller,
      })
        .then(() => enqueueEvent(controller, { type: "completed", runId: id }))
        .catch(async (error) => {
          const message = error instanceof Error ? error.message : "Synthesis failed.";
          await updateRun(supabase, id, "failed", message);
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
