import type { Metadata } from "next";
import { COMPONENTS } from "@/domain/components";
import { PartsBrowser } from "./PartsBrowser";

export const metadata: Metadata = { title: "Parts guide" };

export default function PartsPage() {
  return (
    <div className="container-x pb-10 pt-14">
      <p className="eyebrow">Parts guide</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">What every part does</h1>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
        {COMPONENTS.length} components explained in plain language: what they are, how they work, how they fail and how to care for them.
        Search with the words your mechanic uses.
      </p>
      <PartsBrowser components={COMPONENTS} />
    </div>
  );
}
