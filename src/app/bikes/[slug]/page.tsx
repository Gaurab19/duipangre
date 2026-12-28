import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BIKES, bikeTitle, getBike, getManufacturer, hasModel } from "@/domain/catalog";
import { componentsForBike } from "@/domain/components";
import { problemsFor } from "@/domain/problems";
import { Explorer } from "@/features/explorer/Explorer";
import { VehicleRecord } from "@/features/studio/VehicleRecord";

export function generateStaticParams() {
  return BIKES.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: PageProps<"/bikes/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const bike = getBike(slug);
  return bike ? { title: `${bikeTitle(bike)} in 3D`, description: bike.tagline } : {};
}

export default function BikePage({ params }: PageProps<"/bikes/[slug]">) {
  // params is URL data: read it inside Suspense so the shared App Shell stays instant (Next 16 instant navigations).
  return (
    <Suspense fallback={<StageFallback />}>
      <BikeExplorer params={params} />
    </Suspense>
  );
}

function StageFallback() {
  return <div className="h-[calc(100dvh-4rem)] min-h-[600px] w-full animate-pulse bg-stage" />;
}

async function BikeExplorer({ params }: { params: PageProps<"/bikes/[slug]">["params"] }) {
  const { slug } = await params;
  const bike = getBike(slug);
  if (!bike) notFound();
  const brand = getManufacturer(bike.brand)!;
  const title = `${bike.model}${bike.generation ? ` ${bike.generation}` : ""}`;

  const shared = {
    bike,
    title,
    brandName: brand.name,
    brandAccent: brand.accent,
    components: componentsForBike(bike),
    problems: problemsFor(bike.type),
  };

  return (
    // Both surfaces read ?part= with useSearchParams, so each needs a boundary. Keyed so state resets per bike.
    <Suspense fallback={<StageFallback />}>
      {hasModel(bike) ? <Explorer key={bike.slug} {...shared} /> : <VehicleRecord key={bike.slug} {...shared} />}
    </Suspense>
  );
}
