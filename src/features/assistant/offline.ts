import { getComponent } from "@/domain/components";
import { BIKES, approxDisplacement, bikeTitle } from "@/domain/catalog";
import { PROBLEMS, URGENCY_LABEL } from "@/domain/problems";
import type { AssistantAnswer } from "./schema";
import type { Snippet } from "./knowledge";

/**
 * Deterministic answer built only from retrieved snippets.
 * Used when no AI provider is configured or the provider is unavailable.
 */
export function offlineAnswer(question: string, snippets: Snippet[], componentId?: string): AssistantAnswer {
  const top = snippets[0];
  if (!top) {
    const c = componentId ? getComponent(componentId) : undefined;
    if (c) return fromComponent(c.id, [`component:${c.id}`]);
    return {
      answer: "I couldn't match that to pangre's knowledge base yet.",
      explanation: "Try naming a part (\"chain\", \"spark plug\"), a symptom (\"brake squeal\", \"won't start\"), or a Nepal bike/segment (\"Xpulse\", \"trail\", \"125 cc scooter\").",
      relatedComponents: [],
      followUpQuestions: ["Which bike is good for Nepal trails and off-road?", "Why is my mileage dropping?", "How do I know if my brakes need service?"],
      safetyLevel: "info",
      requiresMechanic: false,
      sources: [],
    };
  }

  const sources = snippets.slice(0, 3).map((s) => s.id);
  // A matching symptom carries the safety advice, so it wins over a part description even when the
  // selected part ranks first (e.g. "front brake feels spongy" with the front brake selected).
  const symptom = snippets.slice(0, 3).find((s) => s.id.startsWith("symptom:"));
  if (symptom) {
    const p = PROBLEMS.find((x) => `symptom:${x.id}` === symptom.id)!;
    const related = componentId && !p.components.includes(componentId) && getComponent(componentId) ? [componentId, ...p.components] : p.components;
    return {
      answer: `${p.title}: ${URGENCY_LABEL[p.urgency].toLowerCase()}. ${p.advice}`,
      explanation: `Things you can safely check yourself: ${p.checks.join(" ")} These are possibilities to narrow down, not a diagnosis — a mechanic should confirm.`,
      relatedComponents: related,
      followUpQuestions: p.components.slice(0, 3).map((id) => `What does the ${getComponent(id)?.name.toLowerCase()} do?`),
      safetyLevel: p.urgency === "stop" ? "stop-riding" : p.urgency === "soon" ? "caution" : "info",
      requiresMechanic: p.urgency !== "plan",
      sources,
    };
  }
  if (top.id.startsWith("component:")) return { ...fromComponent(top.componentIds[0], sources) };
  if (top.id.startsWith("bike:")) return fromBikes(snippets.filter((s) => s.id.startsWith("bike:")).slice(0, 3));
  return {
    answer: top.text,
    explanation: "General riding guidance. Adjust to your bike's owner's manual and local conditions.",
    relatedComponents: [],
    followUpQuestions: ["How do I brake safely in the rain?", "What should I check before a long ride?"],
    safetyLevel: "info",
    requiresMechanic: false,
    sources,
  };
}

function fromBikes(hits: Snippet[]): AssistantAnswer {
  const bikes = hits
    .map((s) => BIKES.find((b) => `bike:${b.slug}` === s.id))
    .filter((b): b is NonNullable<typeof b> => !!b);
  const summary = bikes
    .map((b) => {
      const power = b.quick.find((q) => q.label === "Power")?.value ?? "—";
      const weight = b.quick.find((q) => q.label === "Kerb weight")?.value ?? "—";
      return `${bikeTitle(b)} (${b.segment}, ${approxDisplacement(b.cc)}, ${power}, ${weight}, ${b.cooling}-cooled): ${b.tagline}`;
    })
    .join(" ");
  const lead = bikes[0];
  return {
    answer: bikes.length === 1
      ? `${bikeTitle(lead)}: ${lead.tagline}`
      : `Matching Nepal-market models: ${bikes.map((b) => bikeTitle(b)).join(", ")}.`,
    explanation: `${summary} Figures are unverified headline specs — test ride and confirm the exact showroom variant and owner's manual in Nepal.`,
    relatedComponents: [],
    followUpQuestions: [
      "What should I check before buying or riding in the hills?",
      "How do I maintain the chain or CVT on Nepali roads?",
    ],
    safetyLevel: "info",
    requiresMechanic: false,
    sources: hits.map((s) => s.id),
  };
}

function fromComponent(id: string, sources: string[]): AssistantAnswer {
  const c = getComponent(id)!;
  return {
    answer: `${c.name}: ${c.what}`,
    explanation: `How it works: ${c.how} When it goes wrong: ${c.failure} Watch for: ${c.symptoms.join(", ").toLowerCase()}. Care: ${c.care}`,
    relatedComponents: [c.id],
    followUpQuestions: [`How do I know my ${c.name.toLowerCase()} needs replacing?`, `How much does servicing the ${c.name.toLowerCase()} usually involve?`],
    safetyLevel: c.safety === "critical" ? "caution" : "info",
    requiresMechanic: false,
    sources,
  };
}
