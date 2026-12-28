import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { COMPONENTS } from "@/domain/components";
import { AssistantAnswer } from "@/features/assistant/schema";

/**
 * LLM provider abstraction. The route depends on this interface, not on a
 * vendor SDK, so another provider can be added without touching the API.
 */
export interface AssistantProvider {
  readonly name: string;
  answer(input: { context: string; question: string; history: { role: "user" | "assistant"; content: string }[] }): Promise<AssistantAnswer>;
}

export class ProviderUnavailable extends Error {}
export class ProviderRefused extends Error {}

const SYSTEM = `You are the pangre assistant: a friendly, careful motorcycle and scooter guide for riders in Nepal who are not mechanics.

Rules:
- Base technical facts only on the KNOWLEDGE and VEHICLE context in the user's message. If the context does not cover something, say so and suggest the owner's manual or an authorised workshop.
- Never invent specifications, torque values, clearances, service intervals, OEM part numbers, prices or part compatibility.
- When troubleshooting, describe likely possibilities and simple safe checks. Never present a guess as a confirmed diagnosis.
- Brakes, steering, tyres, suspension leaks reaching the brakes, fuel leaks and overheating are safety-critical: set requiresMechanic to true and use safetyLevel "stop-riding" when riding on could be dangerous.
- relatedComponents must only contain IDs from this list: ${COMPONENTS.map((c) => c.id).join(", ")}.
- sources must only contain snippet IDs that appear in KNOWLEDGE.
- Use plain, short English. Common Nepali-English workshop words (e.g. "self", "mobil", "shocker") are fine.
- Riding-technique questions: give practical, conservative advice suited to Nepali roads (hills, dust, monsoon, mixed traffic).`;

let disabledUntil = 0;

class ClaudeProvider implements AssistantProvider {
  readonly name = "claude";
  private client: Anthropic | null = null;

  private getClient() {
    if (Date.now() < disabledUntil) throw new ProviderUnavailable("AI temporarily disabled");
    if (!this.client) {
      try {
        // Credentials come from the environment (ANTHROPIC_API_KEY) or an `ant auth login` profile.
        this.client = new Anthropic({ maxRetries: 1, timeout: 45_000 });
      } catch {
        disabledUntil = Date.now() + 10 * 60_000;
        throw new ProviderUnavailable("No AI credentials configured");
      }
    }
    return this.client;
  }

  async answer({ context, question, history }: Parameters<AssistantProvider["answer"]>[0]): Promise<AssistantAnswer> {
    const client = this.getClient();
    try {
      const res = await client.beta.messages.parse({
        model: "claude-opus-5-5",
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default", // if a request is declined, the API retries it on a fallback model
        thinking: { type: "adaptive" },
        output_config: { effort: "low", format: betaZodOutputFormat(AssistantAnswer) },
        system: SYSTEM,
        messages: [
          ...history.map((h) => ({ role: h.role, content: h.content })),
          { role: "user", content: `${context}\n\nQUESTION: ${question}` },
        ],
      });
      if (res.stop_reason === "refusal") throw new ProviderRefused("The AI declined this request");
      if (!res.parsed_output) throw new ProviderUnavailable("The AI returned an unreadable answer");
      return res.parsed_output;
    } catch (err) {
      if (err instanceof ProviderRefused || err instanceof ProviderUnavailable) throw err;
      if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
        disabledUntil = Date.now() + 10 * 60_000;
        throw new ProviderUnavailable("AI credentials were rejected");
      }
      if (err instanceof Anthropic.RateLimitError) throw new ProviderUnavailable("AI is busy, try again shortly");
      if (err instanceof Anthropic.APIConnectionError) throw new ProviderUnavailable("Could not reach the AI service");
      if (err instanceof Anthropic.APIError) throw new ProviderUnavailable(`AI error (${err.status})`);
      throw err;
    }
  }
}

let instance: AssistantProvider | null = null;

export function getProvider(): AssistantProvider | null {
  if (process.env.DUIPANGRE_AI === "off") return null;
  return (instance ??= new ClaudeProvider());
}
