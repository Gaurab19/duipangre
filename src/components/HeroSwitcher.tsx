"use client";

import Link from "next/link";
import { useState } from "react";
import type { Bike } from "@/domain/types";
import { HeroStage } from "./Showcase";
import { Icon } from "./Icon";

/** Home hero: full-bleed 3D bike with a headline and a model switcher. */
export function HeroSwitcher({ items, stats }: { items: { bike: Bike; label: string; brand: string }[]; stats: [string, string][] }) {
  const [i, setI] = useState(0);
  const cur = items[i];
  return (
    <section className="relative h-[calc(100dvh-4rem)] min-h-[640px] overflow-hidden bg-stage">
      <HeroStage bike={cur.bike} />
      {/* readability gradients */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,var(--color-stage)_0%,color-mix(in_oklab,var(--color-stage)_70%,transparent)_32%,transparent_55%)] max-lg:bg-[linear-gradient(0deg,var(--color-stage)_0%,color-mix(in_oklab,var(--color-stage)_80%,transparent)_45%,transparent_68%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg to-transparent" />

      <div className="pointer-events-none relative mx-auto flex h-full w-full max-w-[1400px] flex-col justify-end px-5 pb-10 sm:px-10 lg:justify-center lg:pb-0">
        <div className="pointer-events-auto max-w-[540px]">
          <p className="rise flex items-center gap-2.5 text-xs font-semibold text-muted"><span lang="ne" className="font-deva text-sm font-medium">दुईपाङ्ग्रे</span><span aria-hidden="true">·</span><span className="uppercase tracking-[0.25em]">Two wheels, explained</span></p>
          <h1 className="display rise mt-5 text-[3.25rem] sm:text-7xl lg:text-[5.5rem]" style={{ animationDelay: "60ms" }}>
            Know every
            <br />
            part of your
            <br />
            <span className="text-accent">ride.</span>
          </h1>
          <p className="rise mt-6 max-w-md text-lg leading-relaxed text-muted" style={{ animationDelay: "120ms" }}>
            Explore your bike in 3D. When the mechanic says <span className="text-ink">“chain set gayo”</span>, see exactly which part that is, and what to do next.
          </p>
          <div className="rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: "180ms" }}>
            <Link href={`/bikes/${cur.bike.slug}`} className="btn btn-light px-6 py-3 text-[15px]">Explore the {cur.label} <Icon name="arrowRight" size={16} /></Link>
            <Link href="/explore" className="btn px-6 py-3 text-[15px]">Find my bike</Link>
          </div>
          <dl className="rise mt-10 hidden gap-10 sm:flex" style={{ animationDelay: "240ms" }}>
            {stats.map(([n, l]) => (
              <div key={l}>
                <dt className="text-3xl font-semibold tracking-tight">{n}</dt>
                <dd className="mt-1 text-xs text-muted">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="absolute bottom-6 right-5 flex flex-col items-end gap-2 sm:right-10 max-lg:hidden">
        <p className="label">On the stand</p>
        <div className="seg">
          {items.map((it, idx) => (
            <button key={it.bike.slug} aria-pressed={idx === i} onClick={() => setI(idx)}>{it.label}</button>
          ))}
        </div>
      </div>
      <p className="pointer-events-none absolute right-5 top-6 hidden text-xs text-faint sm:right-10 lg:block">{cur.brand} {cur.label} · drag to look around</p>
    </section>
  );
}
