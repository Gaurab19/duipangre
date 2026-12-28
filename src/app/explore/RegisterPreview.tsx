import Image from "next/image";
import Link from "next/link";
import type { BikeSummary, Manufacturer } from "@/domain/types";
import { getManufacturer, referenceModelSlug } from "@/domain/catalog";
import { BikeIdentity, QuickFigures } from "@/components/BikeCard";
import { Icon } from "@/components/Icon";

/**
 * The record of whichever bike is active in the register. With a poster it looks
 * like a studio still; without one it starts with the name and figures, never
 * with an empty media box.
 */
export function RegisterPreview({ bike, brands }: { bike: BikeSummary; brands: Manufacturer[] }) {
  const brand = getManufacturer(bike.brand) ?? brands.find((b) => b.slug === bike.brand);
  return (
    <div key={bike.slug} className="card rise overflow-hidden">
      {bike.hasModel && bike.poster && (
        <div className="relative aspect-[16/10] overflow-hidden bg-stage">
          <Image
            src={bike.poster}
            alt={`${brand?.name ?? ""} ${bike.model}, rendered from its 3D model`}
            fill
            sizes="(min-width: 1024px) 400px, 100vw"
            className="object-cover"
          />
        </div>
      )}
      <div className="p-6">
        <BikeIdentity bike={bike} size="lg" />
        <p className="mt-3 text-sm leading-relaxed text-muted">{bike.tagline}</p>
        {bike.distributor && (
          <p className="mt-2.5 text-xs text-faint">
            Nepal distributor: <span className="text-muted">{bike.distributor}</span>
          </p>
        )}

        <QuickFigures bike={bike} className="mt-5 border-t border-ink/[0.06] pt-5" />

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-ink/[0.06] pt-5">
          {!bike.hasModel && (
            <Link href={`/bikes/${referenceModelSlug(bike)}`} className="btn btn-sm mr-auto" title="Open the closest generic 3D drivetrain reference">
              <Icon name="orbit" size={14} /> Generic 3D
            </Link>
          )}
          <Link href={`/bikes/${bike.slug}`} className="btn btn-primary shrink-0">
            {bike.hasModel ? "Open studio" : "Open record"} <Icon name="arrowRight" size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}
