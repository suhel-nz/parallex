import { workflowRequestSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { Council, CouncilMember, RunStageName } from "@/lib/types";
import { closeStream, enabledMembers, enqueueEvent, runRefinement, updateRun } from "@/lib/workflow";

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new Response("Authentication required.", { status: 401 });
  }

  const parsed = workflowRequestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }

  const { councilId, starterPrompt } = parsed.data;
  const { data: council, error: councilError } = await supabase
    .from("councils")
    .select("*, council_members(*)")
    .eq("id", councilId)
    .single();

  if (councilError || !council) {
    return new Response("Assembly not found.", { status: 404 });
  }

  const typedCouncil = council as Council & { council_members: CouncilMember[] };
  const { executors, synthesizer } = enabledMembers(typedCouncil.council_members);

  if (!executors.length || !synthesizer) {
    return new Response("Assembly needs at least one enabled executor and one enabled synthesizer.", {
      status: 400,
    });
  }

  const { data: run, error: runError } = await supabase
    .from("runs")
    .insert({
      user_id: user.id,
      council_id: councilId,
      starter_prompt: starterPrompt,
      status: "draft",
    })
    .select("id")
    .single();

  if (runError || !run) {
    return new Response(runError?.message ?? "Unable to create inquiry.", { status: 500 });
  }

  const stages: RunStageName[] = ["refinement", "execution", "review", "synthesis"];
  await supabase.from("run_stages").insert(
    stages.map((stage) => ({
      run_id: run.id,
      user_id: user.id,
      stage,
      status: "pending",
    })),
  );

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      enqueueEvent(controller, { type: "run-created", runId: run.id });
      runRefinement({
        supabase,
        userId: user.id,
        runId: run.id,
        council: typedCouncil,
        members: typedCouncil.council_members,
        starterPrompt,
        controller,
      })
        .then(() => enqueueEvent(controller, { type: "checkpoint", runId: run.id, status: "awaiting_refinement" }))
        .catch(async (error) => {
          const message = error instanceof Error ? error.message : "Workflow failed.";
          await updateRun(supabase, run.id, "failed", message);
          enqueueEvent(controller, { type: "error", runId: run.id, message });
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
