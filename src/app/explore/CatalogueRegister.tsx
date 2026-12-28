"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import type { BikeSummary, Manufacturer } from "@/domain/types";
import {
  DEFAULT_QUERY,
  filterBikes,
  filterSummary,
  parseQuery,
  toQueryString,
  type CatalogueQuery,
} from "@/features/catalogue/query";
import { BikeRow, RegisterHead } from "@/components/BikeRow";
import { Icon } from "@/components/Icon";
import { RegisterPreview } from "./RegisterPreview";
import { RegisterToolbar } from "./RegisterToolbar";

const SEARCH_DEBOUNCE = 220;

/**
 * The catalogue: one register of every catalogued bike, with the active record
 * shown beside it. Filters live in the URL, so any view can be shared or
 * reached with the browser's back button.
 */
export function CatalogueRegister({ bikes, brands }: { bikes: BikeSummary[]; brands: Manufacturer[] }) {
  const search = useSearchParams();
  const router = useRouter();
  const query = useMemo(() => parseQuery(search), [search]);
  const [pending, startTransition] = useTransition();
  const [activeSlug, setActiveSlug] = useState<string | null>(null);

  // Free text is local so results change as you type; the URL follows behind it.
  const [text, setText] = useState(query.q);
  const [syncedQ, setSyncedQ] = useState(query.q);
  if (syncedQ !== query.q) {
    setSyncedQ(query.q);
    setText(query.q);
  }

  const replace = useCallback(
    (next: CatalogueQuery) => {
      const qs = toQueryString(next);
      if (qs === search.toString()) return;
      startTransition(() => router.replace(qs ? `/explore?${qs}` : "/explore", { scroll: false }));
    },
    [router, search],
  );

  useEffect(() => {
    if (text.trim() === query.q.trim()) return;
    const id = setTimeout(() => replace({ ...query, q: text }), SEARCH_DEBOUNCE);
    return () => clearTimeout(id);
  }, [text, query, replace]);

  const filtered = useMemo(() => filterBikes(bikes, { ...query, q: text }), [bikes, query, text]);
  const active = filtered.find((b) => b.slug === activeSlug) ?? filtered[0] ?? null;

  // Brand counts reflect every other filter, so a chip never reads as a dead end.
  const brandCounts = useMemo(() => {
    const scoped = filterBikes(bikes, { ...query, q: text, brand: "all" });
    return Object.fromEntries(brands.map((b) => [b.slug, scoped.filter((x) => x.brand === b.slug).length]));
  }, [bikes, brands, query, text]);

  const onChange = (patch: Partial<CatalogueQuery>) => {
    replace({ ...query, q: text, ...patch });
  };

  const onClear = () => {
    setText("");
    replace(DEFAULT_QUERY);
  };

  const labels = filterSummary({ ...query, q: text });

  // Filtering earns its space only once the catalogue is bigger than a handful.
  const filterable = bikes.length > 6;

  return (
    <div className="mt-6">
      {filterable && (
        <RegisterToolbar
          text={text}
          onText={setText}
          query={query}
          brands={brands}
          brandCounts={brandCounts}
          total={bikes.length}
          shown={filtered.length}
          onChange={onChange}
          onClear={onClear}
        />
      )}

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div>
          <div
            aria-busy={pending}
            className={`overflow-hidden rounded-[22px] border border-line bg-surface-2 transition-opacity duration-200 ${pending ? "opacity-60" : "opacity-100"} ${filtered.length ? "divide-y divide-ink/[0.06]" : ""}`}
          >
            {filtered.length > 0 && <RegisterHead />}
            {filtered.map((bike) => (
              <BikeRow key={bike.slug} bike={bike} active={active?.slug === bike.slug} onPreview={() => setActiveSlug(bike.slug)} />
            ))}
          </div>

          {filtered.length === 0 && (
            <div role="status" className="rounded-[22px] border border-line bg-surface-2 px-6 py-16 text-center">
              <h2 className="text-xl font-semibold tracking-tight">No bike matches those filters.</h2>
              {labels.length > 0 && (
                <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                  {labels.map((label) => (
                    <span key={label} className="chip cursor-default">{label}</span>
                  ))}
                </div>
              )}
              <button className="btn btn-primary mt-6" onClick={onClear}>Clear filters</button>
            </div>
          )}

          <p className="mt-4 text-xs leading-relaxed text-faint">
            Every bike here is catalogued from published headline figures. Specs are unverified for the Nepal-market variant,
            so check your own owner&apos;s manual before working on the bike.
          </p>
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-24">
            {active ? (
              <RegisterPreview bike={active} brands={brands} />
            ) : (
              <div className="card grid h-56 place-items-center text-sm text-faint">
                <span className="inline-flex items-center gap-2"><Icon name="search" size={16} /> Pick a bike to see its record</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
