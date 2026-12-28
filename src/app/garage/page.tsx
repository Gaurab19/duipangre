import type { Metadata } from "next";
import { Suspense } from "react";
import { Garage } from "./Garage";

export const metadata: Metadata = { title: "My garage" };

export default function GaragePage() {
  return (
    <div className="container-x pb-10 pt-14">
      <p className="eyebrow">My garage</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">Service diary</h1>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">Log services, parts and costs, and set reminders from your owner&apos;s manual. Saved only in this browser — export a backup if you switch phones.</p>
      <div className="mt-8">
        <Suspense fallback={<div className="card h-80 animate-pulse" />}>
          <Garage />
        </Suspense>
      </div>
    </div>
  );
}
