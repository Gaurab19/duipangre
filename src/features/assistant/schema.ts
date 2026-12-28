import { z } from "zod";

/** Request body for POST /api/v1/assistant. */
export const AssistantRequest = z.object({
  question: z.string().trim().min(2, "Ask a little more").max(600, "Keep questions under 600 characters"),
  bikeSlug: z.string().max(80).optional(),
  componentId: z.string().max(60).optional(),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(2000) }))
    .max(8)
    .optional(),
});
export type AssistantRequest = z.infer<typeof AssistantRequest>;

/** Structured answer returned by both the AI and the offline engine. */
export const AssistantAnswer = z.object({
  answer: z.string().describe("One or two plain-language sentences that directly answer the question."),
  explanation: z.string().describe("Short supporting explanation. Distinguish possibilities from confirmed facts."),
  relatedComponents: z.array(z.string()).describe("Component IDs from the provided list only."),
  followUpQuestions: z.array(z.string()).describe("Up to three short follow-up questions the rider might ask next."),
  safetyLevel: z.enum(["info", "caution", "stop-riding"]),
  requiresMechanic: z.boolean(),
  sources: z.array(z.string()).describe("IDs of the provided knowledge snippets that support the answer."),
});
export type AssistantAnswer = z.infer<typeof AssistantAnswer>;

export interface AssistantResponse {
  data: AssistantAnswer & { mode: "ai" | "offline"; sourceTitles: Record<string, string> };
}
