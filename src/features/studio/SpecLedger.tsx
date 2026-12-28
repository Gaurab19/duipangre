import type { Bike } from "@/domain/types";
import { SPEC_STATUS_LABEL } from "@/domain/catalog";

const COOLING_LABEL = {
  air: "Air-cooled",
  oil: "Air-oil cooled",
  liquid: "Liquid-cooled",
} as const;

/**
 * The figures a rider actually asks about, then the full headline specs, then
 * where they came from. One ledger, aligned label/value rows, no metric tiles.
 */
export function SpecLedger({ bike, compact = false }: { bike: Bike; compact?: boolean }) {
  return (
    <div>
      <h2 className="label">Key figures</h2>
      <dl className="mt-2 divide-y divide-ink/[0.06]">
        {bike.quick.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-4 py-2">
            <dt className="text-[13px] text-muted">{row.label}</dt>
            <dd className="text-sm font-medium tabular-nums text-ink">{row.value}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-4 py-2">
          <dt className="text-[13px] text-muted">Cooling</dt>
          <dd className="text-sm font-medium text-ink">{COOLING_LABEL[bike.cooling]}</dd>
        </div>
        {bike.distributor && (
          <div className="flex items-baseline justify-between gap-4 py-2">
            <dt className="text-[13px] text-muted">Nepal distributor</dt>
            <dd className="text-right text-sm font-medium text-ink">{bike.distributor}</dd>
          </div>
        )}
      </dl>

      {!compact && (
        <>
          <div className="mt-6 flex items-center justify-between gap-3">
            <h2 className="label">Specifications</h2>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${bike.specStatus === "illustrative" ? "bg-ink/[0.05] text-muted" : "bg-warn/10 text-warn"}`}
              title={bike.specSource}
            >
              {SPEC_STATUS_LABEL[bike.specStatus]}
            </span>
          </div>
          <dl className="mt-2 divide-y divide-ink/[0.06]">
            {bike.specs.map((row) => (
              <div key={row.label} className="py-2.5">
                <dt className="text-[13px] text-muted">{row.label}</dt>
                <dd className="mt-0.5 text-sm font-medium leading-snug text-ink">{row.value}</dd>
              </div>
            ))}
          </dl>
          {bike.nepalNotes && (
            <p className="mt-3 rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-muted">
              <strong className="font-medium text-ink">Nepal market: </strong>
              {bike.nepalNotes}
            </p>
          )}
          <p className="mt-3 text-xs leading-relaxed text-faint">{bike.specSource}</p>
        </>
      )}
    </div>
  );
}
