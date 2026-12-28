import { COMPONENTS, getComponent } from "@/domain/components";
import { BIKES, approxDisplacement, bikeTitle, getBike } from "@/domain/catalog";
import { PROBLEMS, RIDING_TIPS, URGENCY_LABEL } from "@/domain/problems";
import type { VehicleType } from "@/domain/types";

/**
 * Tiny retrieval layer over the in-repo knowledge base.
 *
 * Today: lexical (keyword) scoring. Planned: embeddings + pgvector over
 * licensed manuals and curated content. The interface — "give me the top-k
 * snippets for this question and vehicle" — stays the same.
 */

export interface Snippet {
  id: string;
  title: string;
  text: string;
  componentIds: string[];
}

const words = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 2);

const STOP = new Set(["the", "and", "for", "what", "how", "why", "does", "with", "this", "that", "are", "can", "should", "when", "bike", "bikes", "scooter", "scooters", "good", "best", "nepal", "my", "your", "about", "which", "from", "have", "there", "its", "it's", "you"]);

function corpus(type: VehicleType | undefined): Snippet[] {
  const items: Snippet[] = [];
  for (const c of COMPONENTS) {
    if (type && c.only && c.only !== type) continue;
    items.push({
      id: `component:${c.id}`,
      title: c.name,
      text: `${c.name} (also called ${c.aka.join(", ")}). What: ${c.what} How it works: ${c.how} When it fails: ${c.failure} Symptoms: ${c.symptoms.join("; ")}. Care: ${c.care}`,
      componentIds: [c.id],
    });
  }
  for (const p of PROBLEMS) {
    if (type && p.only && p.only !== type) continue;
    items.push({
      id: `symptom:${p.id}`,
      title: p.title,
      text: `${p.title}. Keywords: ${p.words.join(", ")}. Rider checks: ${p.checks.join(" ")} Urgency: ${URGENCY_LABEL[p.urgency]} — ${p.advice}`,
      componentIds: p.components,
    });
  }
  for (const b of BIKES) {
    if (b.brand === "open-models") continue;
    if (type && b.type !== type) continue;
    const quick = b.quick.map((r) => `${r.label}: ${r.value}`).join(", ");
    items.push({
      id: `bike:${b.slug}`,
      title: bikeTitle(b),
      text: `${bikeTitle(b)} (${b.type}, ${b.segment}, ${approxDisplacement(b.cc)}, ${b.cooling}-cooled). ${b.tagline} ${b.nepalNotes ?? ""} ${b.distributor ? `Distributor: ${b.distributor}.` : ""} Key figures (${b.specStatus}): ${quick}.`,
      componentIds: [],
    });
  }
  RIDING_TIPS.forEach((t, i) => items.push({ id: `tip:${i}`, title: t.title, text: `${t.title}: ${t.text}`, componentIds: [] }));
  return items;
}

export function retrieve(question: string, opts: { type?: VehicleType; componentId?: string; k?: number }) {
  const q = words(question).filter((w) => !STOP.has(w));
  const qs = question.toLowerCase();
  const scored = corpus(opts.type).map((s) => {
    const hay = (s.title + " " + s.text).toLowerCase();
    let score = 0;
    for (const w of q) if (hay.includes(w)) score += s.title.toLowerCase().includes(w) ? 3 : 1;
    // whole-phrase matches on aliases ("brake lagdaina", "chain slack")
    if (s.id.startsWith("component:")) {
      const c = getComponent(s.componentIds[0]);
      c?.aka.forEach((a) => { if (a.length > 3 && qs.includes(a.toLowerCase())) score += 4; });
    }
    if (opts.componentId && s.componentIds.includes(opts.componentId)) score += 5;
    return { s, score };
  });
  return scored
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, opts.k ?? 6)
    .map((x) => x.s);
}

export function vehicleContext(slug?: string) {
  const bike = slug ? getBike(slug) : undefined;
  if (!bike) return { bike: undefined, text: "No specific vehicle selected." };
  const quick = bike.quick.map((r) => `${r.label}: ${r.value}`).join("; ");
  const specs = bike.specs.map((r) => `${r.label}: ${r.value}`).join("; ");
  const extra = [
    `Cooling: ${bike.cooling}-cooled`,
    bike.distributor ? `Nepal distributor: ${bike.distributor}` : "",
    bike.nepalNotes ?? "",
  ].filter(Boolean).join(". ");
  return {
    bike,
    text: `${bikeTitle(bike)} — ${bike.type}, ${bike.segment}. ${extra}. Key figures (${bike.specStatus}): ${quick}. Specs: ${specs}.`,
  };
}
