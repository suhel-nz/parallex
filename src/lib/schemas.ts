import { z } from "zod";

export const workflowRequestSchema = z.object({
  councilId: z.string().uuid(),
  starterPrompt: z.string().trim().min(1, "Starter prompt is required."),
});

export const executeRequestSchema = z.object({
  refinedPrompt: z.string().trim().min(1, "Refined prompt is required."),
});

export const reviewRequestSchema = z.object({
  reviewInstructions: z.string().trim().optional().default(""),
});

export const synthesisRequestSchema = z.object({
  synthesisInstructions: z.string().trim().optional().default(""),
});

export const reviewerOutputSchema = z.object({
  comparison: z.string(),
  strengths: z.array(z.string()).default([]),
  gaps: z.array(z.string()).default([]),
  recommendation: z.string(),
});

export const councilFormSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1),
  description: z.string().trim().optional(),
  refinementEnabled: z.coerce.boolean().default(true),
  reviewEnabled: z.coerce.boolean().default(true),
  members: z.array(
    z.object({
      role: z.enum(["refiner", "executor", "reviewer", "synthesizer"]),
      provider: z.enum(["openai", "anthropic", "google"]),
      model: z.string().trim().min(1),
      instructions: z.string().trim().optional(),
      enabled: z.coerce.boolean().default(true),
    }),
  ),
});
