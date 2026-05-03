import { createClient } from "@/lib/supabase/server";
import { buildRunMarkdown } from "@/lib/run-markdown";
import type { ModelResponse, Review, Run, Synthesis } from "@/lib/types";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return new Response("Authentication required.", { status: 401 });

  const { data: run, error: runError } = await supabase
    .from("runs")
    .select("starter_prompt, refined_prompt")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (runError || !run) return new Response("Run not found.", { status: 404 });

  const [{ data: responses = [] }, { data: reviews = [] }, { data: syntheses = [] }] = await Promise.all([
    supabase
      .from("model_responses")
      .select("*")
      .eq("run_id", id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("reviews")
      .select("*")
      .eq("run_id", id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("syntheses")
      .select("*")
      .eq("run_id", id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
  ]);

  const markdown = buildRunMarkdown({
    ...(run as Pick<Run, "starter_prompt" | "refined_prompt">),
    model_responses: responses as ModelResponse[],
    reviews: reviews as Review[],
    syntheses: syntheses as Synthesis[],
  });

  return Response.json({ markdown });
}
