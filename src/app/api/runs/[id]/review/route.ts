import { reviewRequestSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { closeStream, enqueueEvent, loadRunCouncil, runReview, updateRun } from "@/lib/workflow";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return new Response("Authentication required.", { status: 401 });

  const parsed = reviewRequestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }

  const { run, members } = await loadRunCouncil(supabase, id, user.id);
  const refinedPrompt = run.refined_prompt;
  if (!refinedPrompt) return new Response("Refined prompt is required before review.", { status: 400 });

  await supabase
    .from("runs")
    .update({ review_instructions: parsed.data.reviewInstructions })
    .eq("id", id);

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      runReview({
        supabase,
        userId: user.id,
        runId: id,
        members,
        refinedPrompt,
        reviewInstructions: parsed.data.reviewInstructions,
        controller,
      })
        .then(() => enqueueEvent(controller, { type: "checkpoint", runId: id, status: "awaiting_synthesis" }))
        .catch(async (error) => {
          const message = error instanceof Error ? error.message : "Review failed.";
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
