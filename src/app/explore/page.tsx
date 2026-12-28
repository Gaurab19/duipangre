import type { Metadata } from "next";
import { Suspense } from "react";
import { BIKES, MANUFACTURERS, hasModel, toSummary } from "@/domain/catalog";
import { CatalogueRegister } from "./CatalogueRegister";

export const metadata: Metadata = { title: "Explore bikes & scooters" };

export default function ExplorePage() {
  const modelled = BIKES.filter(hasModel).length;
  return (
    <div className="container-x pb-16 pt-14">
      <h1 className="display max-w-3xl text-5xl sm:text-6xl">Pick your ride</h1>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
        {modelled === BIKES.length
          ? `Every bike here opens in the 3D studio. The list grows when a licensed model of another bike is available.`
          : `${BIKES.length} motorcycles and scooters catalogued for Nepal. ${modelled} open in the 3D studio; the rest have full specs, the parts guide and the symptom checks while their models are pending.`}
      </p>
      <Suspense fallback={<RegisterSkeleton />}>
        <CatalogueRegister bikes={BIKES.map(toSummary)} brands={MANUFACTURERS} />
      </Suspense>
    </div>
  );
}

/** Same block heights as the live toolbar and register, so nothing jumps on hydration. */
function RegisterSkeleton() {
  return (
    <div className="mt-6">
      <div className="h-10 max-w-sm rounded-xl bg-surface-3" />
      <div className="mt-3 h-8 w-full max-w-3xl rounded-full bg-surface-2" />
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="h-[480px] rounded-[22px] border border-line bg-surface-2" />
        <div className="hidden h-72 rounded-[22px] border border-line bg-surface-2 lg:block" />
      </div>
    </div>
  );
}
