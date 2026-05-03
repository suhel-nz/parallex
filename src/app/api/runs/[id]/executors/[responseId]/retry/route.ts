import { createClient } from "@/lib/supabase/server";
import { loadRunCouncil, rerunExecutor } from "@/lib/workflow";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string; responseId: string }> }) {
  const { id, responseId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return new Response("Authentication required.", { status: 401 });

  const { run, members } = await loadRunCouncil(supabase, id, user.id);
  if (!run.refined_prompt) return new Response("Refined prompt is required before retrying an executor.", { status: 400 });

  try {
    await rerunExecutor({
      supabase,
      userId: user.id,
      runId: id,
      responseId,
      members,
      refinedPrompt: run.refined_prompt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to retry executor.";
    return new Response(message, { status: 500 });
  }

  return Response.json({ ok: true });
}
