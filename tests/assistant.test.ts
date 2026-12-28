import { describe, expect, it } from "vitest";
import { AssistantAnswer, AssistantRequest } from "@/features/assistant/schema";
import { retrieve } from "@/features/assistant/knowledge";
import { offlineAnswer } from "@/features/assistant/offline";
import { haversineKm } from "@/features/workshops/overpass";

describe("AssistantRequest validation", () => {
  it("accepts a normal question", () => {
    expect(AssistantRequest.safeParse({ question: "Why does my chain make noise?" }).success).toBe(true);
  });
  it("rejects empty, oversized and over-long history", () => {
    expect(AssistantRequest.safeParse({ question: "" }).success).toBe(false);
    expect(AssistantRequest.safeParse({ question: "x".repeat(601) }).success).toBe(false);
    const history = Array.from({ length: 9 }, () => ({ role: "user", content: "hi" }));
    expect(AssistantRequest.safeParse({ question: "hello there", history }).success).toBe(false);
  });
});

describe("retrieval + offline answer", () => {
  it("finds chain material for a Nepali-English chain question", () => {
    const hits = retrieve("chain set gayo, awaj aaucha", { type: "motorcycle" });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((h) => h.id.includes("chain"))).toBe(true);
  });

  it("does not suggest chain parts for scooters", () => {
    const hits = retrieve("chain noise", { type: "scooter" });
    expect(hits.some((h) => h.id === "symptom:chain")).toBe(false);
  });

  it("produces a schema-valid, safety-aware brake answer", () => {
    const q = "my brakes feel spongy";
    const a = offlineAnswer(q, retrieve(q, { type: "motorcycle" }));
    expect(AssistantAnswer.safeParse(a).success).toBe(true);
    expect(a.safetyLevel).not.toBe("info");
    expect(a.requiresMechanic).toBe(true);
  });
  it("answers Nepal bike recommendation questions from the catalogued lineup", () => {
    const q = "Which dual-sport trail bike is good in Nepal?";
    const hits = retrieve(q, { type: "motorcycle" });
    expect(hits.some((h) => h.id.startsWith("bike:"))).toBe(true);
    const a = offlineAnswer(q, hits);
    expect(AssistantAnswer.safeParse(a).success).toBe(true);
    expect(a.sources.some((s) => s.startsWith("bike:"))).toBe(true);
  });
});

describe("offline safety with a selected part", () => {
  it("still flags a spongy brake when the brake itself is selected", () => {
    const q = "my front brake feels spongy, is it safe?";
    const a = offlineAnswer(q, retrieve(q, { type: "motorcycle", componentId: "front-brake" }), "front-brake");
    expect(a.requiresMechanic).toBe(true);
    expect(a.safetyLevel).not.toBe("info");
    expect(a.relatedComponents).toContain("front-brake");
  });
});

describe("haversineKm", () => {
  it("Kathmandu→Pokhara is roughly 140 km as the crow flies", () => {
    const d = haversineKm(27.7049, 85.3143, 28.2096, 83.9856);
    expect(d).toBeGreaterThan(130);
    expect(d).toBeLessThan(150);
  });
});
