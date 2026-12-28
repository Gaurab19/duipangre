import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MANUFACTURERS, bikesByBrand, getManufacturer, hasModel } from "@/domain/catalog";
import { BikeCard } from "@/components/BikeCard";

export function generateStaticParams() {
  return MANUFACTURERS.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: PageProps<"/brands/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const m = getManufacturer(slug);
  return m ? { title: `${m.name} bikes & scooters` } : {};
}

export default function BrandPage({ params }: PageProps<"/brands/[slug]">) {
  return (
    <Suspense fallback={<div className="container-x pb-10 pt-14"><div className="card h-64 animate-pulse" /></div>}>
      <Brand params={params} />
    </Suspense>
  );
}

async function Brand({ params }: { params: PageProps<"/brands/[slug]">["params"] }) {
  const { slug } = await params;
  const brand = getManufacturer(slug);
  if (!brand) notFound();
  const bikes = bikesByBrand(slug);
  return (
    <div className="container-x pb-10 pt-14">
      <Link href="/explore" className="text-xs text-muted hover:text-ink">← All manufacturers</Link>
      <div className="mt-4 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow" style={{ color: brand.accent }}>{brand.country}</p>
          <h1 className="display mt-3 text-6xl sm:text-7xl">{brand.name}</h1>
          <p className="mt-2 max-w-xl text-muted">{brand.blurb}</p>
        </div>
        <p className="hidden text-sm tabular-nums text-faint sm:block">
          {bikes.length} {bikes.length === 1 ? "bike" : "bikes"} · {bikes.filter(hasModel).length} in 3D
        </p>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {bikes.map((b) => <BikeCard key={b.slug} bike={b} />)}
      </div>
    </div>
  );
}
