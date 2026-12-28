"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AssistantChat } from "@/features/assistant/AssistantChat";
import { demoBikeSlug } from "@/domain/catalog";

export function AssistantPage({ bikes }: { bikes: { slug: string; title: string; type: string }[] }) {
  const [slug, setSlug] = useState("");
  const router = useRouter();
  const bike = bikes.find((b) => b.slug === slug);
  const starters = bike?.type === "scooter"
    ? ["Why does my scooter shudder when pulling away?", "My self-start is weak — what should I check?", "How do I ride safely in the monsoon?", "What does the CVT do?"]
    : bike
      ? ["Mechanic says my chain set is gone — what does that mean?", "Why is there oil on my front fork?", "My bike won't start in the morning", "How do I ride downhill on a ghat road?", "Blue smoke from the silencer?"]
      : ["Which bike is good for Nepal trails and off-road?", "Which scooter is good for steep Kathmandu roads?", "Compare Classic 350 and Honda CB350", "Mechanic says my chain set is gone — what does that mean?", "Why is there oil on my front fork?"];

  return (
    <div className="card flex h-[70vh] min-h-[520px] flex-col p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label htmlFor="bike" className="text-xs text-muted">My bike</label>
        <select id="bike" className="input max-w-xs py-2" value={slug} onChange={(e) => setSlug(e.target.value)}>
          <option value="">Not specified</option>
          {bikes.map((b) => <option key={b.slug} value={b.slug}>{b.title}</option>)}
        </select>
      </div>
      <div className="min-h-0 flex-1">
        <AssistantChat
          key={slug}
          bikeSlug={slug || undefined}
          bikeName={bike?.title}
          starters={starters}
          onShowComponent={(id) => router.push(`/bikes/${slug || demoBikeSlug(bike?.type === "scooter" ? "scooter" : "motorcycle")}?part=${id}`)}
        />
      </div>
    </div>
  );
}
