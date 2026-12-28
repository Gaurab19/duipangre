import Link from "next/link";
import type { BikeSummary } from "@/domain/types";
import { displacementLabel, getManufacturer } from "@/domain/catalog";
import { Icon } from "./Icon";

/**
 * Column template shared by the register header and its rows, so figures line up
 * across both states and the layout never shifts as the list is filtered.
 */
export const REGISTER_COLUMNS =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[minmax(0,1.6fr)_0.7fr_0.5fr_auto] xl:grid-cols-[minmax(0,1.6fr)_0.7fr_0.5fr_0.55fr_0.55fr_auto]";

/** One catalogue entry. Always a real link, so keyboard and middle-click work. */
export function BikeRow({ bike, active, onPreview }: { bike: BikeSummary; active: boolean; onPreview?: () => void }) {
  const brand = getManufacturer(bike.brand);
  const weight = bike.quick.find((q) => q.label === "Kerb weight")?.value ?? "—";
  const tank = bike.quick.find((q) => q.label === "Tank")?.value ?? "—";

  return (
    <Link
      href={`/bikes/${bike.slug}`}
      onMouseEnter={onPreview}
      onFocus={onPreview}
      className={`${REGISTER_COLUMNS} group px-4 py-4 transition-colors duration-150 sm:px-5 ${
        active ? "bg-surface" : "hover:bg-white/60"
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="truncate text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: brand?.accent }}>
            {brand?.name}
          </p>
          {bike.hasModel && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ink/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-ink">
              3D
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate text-[15px] font-medium tracking-tight text-ink">
          {bike.model}
          {bike.generation && <span className="ml-1.5 text-xs font-normal text-muted">{bike.generation}</span>}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted md:hidden">
          {bike.segment} · {displacementLabel(bike.cc)}
        </p>
      </div>

      <p className="hidden truncate text-[13px] text-muted md:block">{bike.segment}</p>
      <p className="hidden text-[13px] tabular-nums text-muted md:block">{displacementLabel(bike.cc)}</p>
      <p className="hidden text-[13px] tabular-nums text-muted xl:block">{weight}</p>
      <p className="hidden text-[13px] tabular-nums text-muted xl:block">{tank}</p>

      <span
        aria-hidden="true"
        className="grid h-8 w-8 shrink-0 place-items-center justify-self-end rounded-full border border-line text-ink transition group-hover:border-ink group-hover:bg-ink group-hover:text-white"
      >
        <Icon name="arrowRight" size={14} />
      </span>
    </Link>
  );
}

export function RegisterHead() {
  return (
    <div className={`${REGISTER_COLUMNS} border-b border-ink/[0.06] px-4 py-2.5 sm:px-5`} aria-hidden="true">
      <span className="label">Bike</span>
      <span className="label hidden md:block">Segment</span>
      <span className="label hidden md:block">Engine</span>
      <span className="label hidden xl:block">Kerb</span>
      <span className="label hidden xl:block">Tank</span>
      <span aria-hidden="true" />
    </div>
  );
}
