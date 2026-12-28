import Image from "next/image";
import Link from "next/link";
import type { Bike, BikeSummary, SpecRow } from "@/domain/types";
import { approxDisplacement, getManufacturer } from "@/domain/catalog";
import { Icon } from "./Icon";

type CardBike = Bike | BikeSummary;

const QUICK_LABELS = ["Power", "Torque", "Kerb weight", "Tank"];

const COOLING_LABEL = {
  air: "Air-cooled",
  oil: "Oil-cooled",
  liquid: "Liquid-cooled",
} as const;

function quickValue(bike: CardBike, label: string) {
  return bike.quick.find((row) => row.label === label)?.value ?? "—";
}

function hasModel(bike: CardBike) {
  return "hasModel" in bike ? bike.hasModel : bike.assets.length > 0;
}

/** Brand, model and the one-line description. Shared by cards, rows and the record page. */
export function BikeIdentity({ bike, size = "sm" }: { bike: CardBike; size?: "sm" | "lg" }) {
  const brand = getManufacturer(bike.brand);
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: brand?.accent }}>
        {brand?.name}
      </p>
      <h3 className={`mt-1 font-semibold tracking-tight ${size === "lg" ? "text-2xl" : "text-lg"}`}>
        {bike.model}
        {bike.generation && <span className="font-normal text-muted"> {bike.generation}</span>}
      </h3>
      <p className="mt-0.5 text-sm text-muted">
        {bike.segment} · {approxDisplacement(bike.cc)}
      </p>
    </div>
  );
}

/** The four headline figures as a compact label/value block. */
export function QuickFigures({ bike, columns = 2, className = "" }: { bike: CardBike; columns?: 2 | 4; className?: string }) {
  const rows: SpecRow[] = QUICK_LABELS.map((label) => ({ label, value: quickValue(bike, label) }));
  return (
    <dl className={`grid gap-x-4 gap-y-3 ${columns === 4 ? "sm:grid-cols-4" : "grid-cols-2"} ${className}`}>
      {rows.map((row) => (
        <div key={row.label} className="min-w-0">
          <dt className="label">{row.label}</dt>
          <dd className="mt-1 text-sm font-medium leading-snug text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * A bike as a card. The media slot always carries something real: the studio
 * poster when a mesh exists, otherwise the headline figures. There is no empty
 * image box waiting for art that does not exist.
 */
export function BikeCard({ bike, large = false, priority = false }: { bike: CardBike; large?: boolean; priority?: boolean }) {
  const modelled = hasModel(bike);
  const brand = getManufacturer(bike.brand);
  return (
    <Link
      href={`/bikes/${bike.slug}`}
      className="card group relative flex flex-col overflow-hidden transition hover:border-ink/20 hover:shadow-lift"
    >
      <div className={`relative overflow-hidden bg-stage ${large ? "aspect-[16/10]" : "aspect-[4/3]"}`}>
        {bike.poster ? (
          <Image
            src={bike.poster}
            alt={`${brand?.name ?? ""} ${bike.model}, rendered from its 3D model`}
            fill
            sizes={large ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"}
            priority={priority}
            className="object-cover transition duration-700 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col bg-surface-2 p-5">
            <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: brand?.accent ?? "var(--color-accent)" }} aria-hidden="true" />
            <div className="flex items-start justify-between gap-3">
              {/* A bike can have a mesh before anyone has rendered its poster. */}
              <p className="label">{modelled ? "3D model" : COOLING_LABEL[bike.cooling]}</p>
              {!modelled && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-medium text-muted">
                  Specs &amp; parts
                </span>
              )}
            </div>
            <p className="mt-3 line-clamp-3 max-w-[36ch] text-sm leading-relaxed text-muted">{bike.tagline}</p>
            <QuickFigures bike={bike} className="mt-auto" />
          </div>
        )}
        {modelled && bike.poster && (
          <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-medium text-ink backdrop-blur">
            <Icon name="orbit" size={13} /> Explore in 3D
          </span>
        )}
      </div>
      <div className="flex flex-1 items-end justify-between gap-3 p-5">
        <BikeIdentity bike={bike} size={large ? "lg" : "sm"} />
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-ink transition group-hover:border-ink group-hover:bg-ink group-hover:text-white">
          <Icon name="arrowRight" size={16} />
        </span>
      </div>
    </Link>
  );
}
