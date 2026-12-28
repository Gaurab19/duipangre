"use client";

import type { Manufacturer } from "@/domain/types";
import type { CatalogueQuery } from "@/features/catalogue/query";
import { CC_BANDS, MODEL_FILTERS, SORTS } from "@/features/catalogue/query";
import { Icon } from "@/components/Icon";

const TYPES = [
  { id: "all", label: "All" },
  { id: "motorcycle", label: "Motorcycle" },
  { id: "scooter", label: "Scooter" },
] as const;

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex w-full min-w-0 flex-wrap items-center gap-2 md:w-auto md:shrink-0 md:flex-nowrap">
      <span className="label shrink-0">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5 md:shrink-0 md:flex-nowrap" role="group" aria-label={label}>{children}</div>
    </div>
  );
}

export function RegisterToolbar({ text, onText, query, brands, brandCounts, total, shown, onChange, onClear }: {
  text: string;
  onText: (value: string) => void;
  query: CatalogueQuery;
  brands: Manufacturer[];
  brandCounts: Record<string, number>;
  total: number;
  shown: number;
  onChange: (patch: Partial<CatalogueQuery>) => void;
  onClear: () => void;
}) {
  const dirty = text.trim() !== "" || query.type !== "all" || query.brand !== "all" || query.cc !== "all" || query.model !== "all" || query.sort !== "name";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative w-full sm:max-w-sm sm:flex-1">
          <Icon name="search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
          <input
            className="input pl-10"
            value={text}
            onChange={(e) => onText(e.target.value)}
            placeholder="Search brand, model or type"
            aria-label="Search bikes"
            autoComplete="off"
            type="search"
          />
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
          <label className="sr-only" htmlFor="brand-filter">Brand</label>
          <select
            id="brand-filter"
            className="input min-w-0 flex-1 cursor-pointer py-2 sm:w-auto sm:flex-none"
            value={query.brand}
            onChange={(e) => onChange({ brand: e.target.value })}
          >
            <option value="all">All brands</option>
            {brands.map((b) => (
              <option key={b.slug} value={b.slug}>{b.name} ({brandCounts[b.slug] ?? 0})</option>
            ))}
          </select>

          <label className="sr-only" htmlFor="sort-filter">Sort</label>
          <select
            id="sort-filter"
            className="input min-w-0 flex-1 cursor-pointer py-2 sm:w-auto sm:flex-none"
            value={query.sort}
            onChange={(e) => onChange({ sort: e.target.value as CatalogueQuery["sort"] })}
          >
            {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>

        <p className="text-[13px] tabular-nums text-muted sm:ml-auto" aria-live="polite">
          {shown === total ? `${total} bikes` : `${shown} of ${total}`}
        </p>
      </div>

      <div className="scroll-thin flex flex-wrap items-center gap-2 pb-1 md:flex-nowrap md:gap-5 md:overflow-x-auto">
        <Group label="Type">
          {TYPES.map((t) => (
            <button
              key={t.id}
              className={`chip shrink-0 ${query.type === t.id ? "chip-on" : ""}`}
              aria-pressed={query.type === t.id}
              onClick={() => onChange({ type: t.id })}
            >
              {t.label}
            </button>
          ))}
        </Group>

        <span className="hidden h-4 w-px shrink-0 bg-line md:block" aria-hidden="true" />

        <Group label="Engine">
          {CC_BANDS.map((b) => (
            <button
              key={b.id}
              className={`chip shrink-0 ${query.cc === b.id ? "chip-on" : ""}`}
              aria-pressed={query.cc === b.id}
              onClick={() => onChange({ cc: b.id })}
            >
              {b.label}
            </button>
          ))}
        </Group>

        <span className="hidden h-4 w-px shrink-0 bg-line md:block" aria-hidden="true" />

        <Group label="3D model">
          {MODEL_FILTERS.map((m) => (
            <button
              key={m.id}
              className={`chip shrink-0 ${query.model === m.id ? "chip-on" : ""}`}
              aria-pressed={query.model === m.id}
              onClick={() => onChange({ model: m.id })}
            >
              {m.label}
            </button>
          ))}
        </Group>

        {dirty && (
          <button className="shrink-0 text-[13px] font-medium text-accent underline-offset-4 hover:underline" onClick={onClear}>
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
