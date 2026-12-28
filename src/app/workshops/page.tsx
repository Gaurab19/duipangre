import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkshopFinder } from "@/features/workshops/WorkshopFinder";

export const metadata: Metadata = { title: "Find a workshop" };

export default function WorkshopsPage() {
  return (
    <div className="container-x pb-10 pt-14">
      <p className="eyebrow">Workshops</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">Find help nearby</h1>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">Motorcycle workshops and dealers from OpenStreetMap, sorted by distance. Verified pangre workshop profiles are on the roadmap.</p>
      <div className="mt-8">
        <Suspense fallback={<div className="card h-[72vh] animate-pulse" />}>
          <WorkshopFinder />
        </Suspense>
      </div>
    </div>
  );
}
