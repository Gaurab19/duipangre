import { getComponent } from "@/domain/components";
import { AssistantRequest, type AssistantAnswer } from "@/features/assistant/schema";
import { retrieve, vehicleContext } from "@/features/assistant/knowledge";
import { offlineAnswer } from "@/features/assistant/offline";
import { getProvider, ProviderRefused, ProviderUnavailable } from "@/server/ai/provider";
import { fail, ok, requestId } from "@/server/http";
import { clientKey, rateLimit } from "@/server/rateLimit";

/**
 * POST /api/v1/assistant
 * Retrieval-augmented motorcycle assistant. Falls back to the offline
 * engine when the AI provider is not configured or unavailable.
 */
export async function POST(req: Request) {
  const id = requestId();
  const limit = rateLimit(`assistant:${clientKey(req)}`, 20, 10 * 60_000);
  if (!limit.ok) return fail(429, "rate_limited", `Too many questions. Try again in ${limit.retryAfterSec}s.`, undefined, id);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "invalid_json", "Request body must be JSON.", undefined, id);
  }
  const parsed = AssistantRequest.safeParse(body);
  if (!parsed.success) return fail(422, "validation_failed", "Invalid request.", parsed.error.flatten().fieldErrors, id);
  const { question, bikeSlug, componentId, history = [] } = parsed.data;

  const vehicle = vehicleContext(bikeSlug);
  const component = componentId ? getComponent(componentId) : undefined;
  const snippets = retrieve(`${question} ${component?.name ?? ""}`, { type: vehicle.bike?.type, componentId: component?.id, k: 6 });
  const sourceTitles = Object.fromEntries(snippets.map((s) => [s.id, s.title]));

  const context = [
    `VEHICLE: ${vehicle.text}`,
    component ? `SELECTED COMPONENT: ${component.id} (${component.name})` : "",
    "KNOWLEDGE:",
    ...snippets.map((s) => `[${s.id}] ${s.text}`),
  ].filter(Boolean).join("\n");

  let mode: "ai" | "offline" = "offline";
  let answer: AssistantAnswer;
  let notice: string | undefined;
  const provider = getProvider();
  try {
    if (!provider) throw new ProviderUnavailable("AI disabled");
    answer = await provider.answer({ context, question, history });
    mode = "ai";
  } catch (err) {
    if (!(err instanceof ProviderUnavailable || err instanceof ProviderRefused)) console.error(`[assistant ${id}]`, err);
    notice = err instanceof Error ? err.message : "AI unavailable";
    answer = offlineAnswer(question, snippets, component?.id);
  }

  // Never trust model output blindly: keep only known component IDs and retrieved sources.
  answer.relatedComponents = [...new Set(answer.relatedComponents)].filter((c) => !!getComponent(c)).slice(0, 6);
  answer.sources = answer.sources.filter((s) => s in sourceTitles);
  answer.followUpQuestions = answer.followUpQuestions.slice(0, 3);

  return ok({ ...answer, mode, sourceTitles }, { notice, remaining: limit.remaining }, { id });
}
