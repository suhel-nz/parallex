import { friendlyModelName, providerDisplayName } from "@/lib/model-display";
import type { ModelResponse, Review, Run, Synthesis } from "@/lib/types";

type RunMarkdownData = Pick<Run, "starter_prompt" | "refined_prompt"> & {
  model_responses: ModelResponse[];
  reviews: Review[];
  syntheses: Synthesis[];
};

export function buildRunMarkdown(run: RunMarkdownData) {
  const reviewSection = run.reviews.length
    ? run.reviews
        .map(
          (review, index) =>
            `### Reviewer #${index + 1} (${providerDisplayName(review.provider)} · ${friendlyModelName(review.provider, review.model)})\n\n${review.comparison}\n\n**Recommendation:** ${review.recommendation}`,
        )
        .join("\n\n")
    : "_Waiting for reviewer notes._";

  const synthesisSection = run.syntheses.length
    ? run.syntheses
        .map(
          (synthesis, index) =>
            `### Synthesizer #${index + 1} (${providerDisplayName(synthesis.provider)} · ${friendlyModelName(synthesis.provider, synthesis.model)})\n\n${synthesis.content}`,
        )
        .join("\n\n")
    : "_Waiting for synthesis._";

  const executionSection = run.model_responses.length
    ? run.model_responses
        .map((response, index) => {
          const parts = [
            `### Executor #${index + 1} (${providerDisplayName(response.provider)} · ${friendlyModelName(response.provider, response.model)})`,
          ];
          if (response.error_message) parts.push(`> Error: ${response.error_message}`);
          if (response.content?.trim()) parts.push(response.content.trim());
          if (!response.error_message && !response.content?.trim()) parts.push("_Waiting for this executor response._");
          return parts.join("\n\n");
        })
        .join("\n\n")
    : "_Waiting for executor responses._";

  return [
    "# Inquiry output",
    "## Original prompt",
    run.starter_prompt.trim() || "_No original prompt._",
    "## Refined prompt",
    (run.refined_prompt || run.starter_prompt).trim() || "_Waiting for refinement._",
    "## Executor responses",
    executionSection,
    "## Reviewer notes",
    reviewSection,
    "## Final synthesis",
    synthesisSection,
  ].join("\n\n");
}
