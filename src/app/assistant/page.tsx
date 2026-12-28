import type { Metadata } from "next";
import { BIKES, bikeTitle } from "@/domain/catalog";
import { AssistantPage } from "./AssistantPage";

export const metadata: Metadata = { title: "AI assistant" };

export default function Page() {
  const bikes = BIKES.map((b) => ({ slug: b.slug, title: bikeTitle(b), type: b.type }))
    .sort((a, b) => a.title.localeCompare(b.title));
  return (
    <div className="container-x pb-10 pt-14">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="eyebrow">AI assistant</p>
          <h1 className="display mt-4 text-5xl sm:text-6xl">Your pocket mechanic</h1>
          <p className="mt-3 text-muted">
            Ask about a noise, a warning light, a part your mechanic mentioned, maintenance, or how to ride better on Nepali roads.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-muted">
            <li className="flex gap-3"><span className="text-accent">●</span><span>Answers are grounded in pangre&apos;s parts and symptom knowledge, with sources shown.</span></li>
            <li className="flex gap-3"><span className="text-accent">●</span><span>It separates <em>possibilities</em> from a confirmed diagnosis and won&apos;t invent specs or part numbers.</span></li>
            <li className="flex gap-3"><span className="text-accent">●</span><span>Safety-critical issues are flagged with a clear “stop riding” warning.</span></li>
            <li className="flex gap-3"><span className="text-accent">●</span><span>Works offline with a built-in guide when the AI service isn&apos;t configured.</span></li>
          </ul>
        </div>
        <AssistantPage bikes={bikes} />
      </div>
    </div>
  );
}
