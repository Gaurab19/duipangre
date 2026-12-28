import Link from "next/link";
import type { Bike } from "@/domain/types";
import { approxDisplacement } from "@/domain/catalog";
import { Icon } from "@/components/Icon";

const COOLING_LABEL = {
  air: "Air-cooled",
  oil: "Oil-cooled",
  liquid: "Liquid-cooled",
} as const;

export type ViewerSummary =
  | { kind: "none" }
  | { kind: "loading"; fileName: string }
  | { kind: "ready"; fileName: string; mapped: number; unmapped: number }
  | { kind: "error"; fileName: string; message: string };

/**
 * Identity and status for a bike whose mesh is pending. The status strip says
 * what is missing and offers the one thing that can change it: opening a file.
 */
export function RecordMasthead({ bike, title, brandName, brandAccent, viewer, onOpenFile, onCloseModel }: {
  bike: Bike;
  title: string;
  brandName: string;
  brandAccent?: string;
  viewer: ViewerSummary;
  onOpenFile: () => void;
  onCloseModel: () => void;
}) {
  const busy = viewer.kind === "loading";

  return (
    <header className="border-b border-line pb-7">
      <nav className="flex items-center gap-2 text-xs text-muted" aria-label="Breadcrumb">
        <Link href="/explore" className="inline-flex items-center gap-1.5 hover:text-ink"><Icon name="arrowLeft" size={14} /> All bikes</Link>
        <span className="text-faint" aria-hidden="true">/</span>
        <Link href={`/brands/${bike.brand}`} className="hover:text-ink">{brandName}</Link>
      </nav>

      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: brandAccent ?? "var(--color-accent)" }}>{brandName}</p>
      <h1 className="display mt-1 text-4xl sm:text-5xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">
        {bike.segment} · {approxDisplacement(bike.cc)} · {COOLING_LABEL[bike.cooling]} · {bike.type === "scooter" ? "Scooter" : "Motorcycle"}
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {viewer.kind === "none" && (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted">
              Model pending
            </span>
            <p className="text-[13px] text-muted">No 3D model for this bike yet. Specs, parts and symptoms work as normal.</p>
          </>
        )}

        {viewer.kind === "loading" && (
          <p className="inline-flex items-center gap-2 text-[13px] text-muted">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink/70 border-t-transparent" aria-hidden="true" />
            Opening {viewer.fileName}
          </p>
        )}

        {viewer.kind === "ready" && (
          <p className="inline-flex flex-wrap items-center gap-2 text-[13px] text-muted">
            <span className="font-medium text-ink">{viewer.fileName}</span>
            <span aria-hidden="true">·</span>
            <span>{viewer.mapped} parts matched{viewer.unmapped ? `, ${viewer.unmapped} meshes not matched` : ""}</span>
            <button className="font-medium text-accent underline-offset-4 hover:underline" onClick={onCloseModel}>Close model</button>
          </p>
        )}

        {viewer.kind === "error" && (
          <p className="inline-flex flex-wrap items-center gap-2 text-[13px] text-danger">
            {viewer.message}
            <button className="font-medium underline underline-offset-4" onClick={onOpenFile}>Try another file</button>
          </p>
        )}

        {viewer.kind !== "ready" && (
          <button className="btn btn-sm" onClick={onOpenFile} disabled={busy}>
            <Icon name="upload" size={13} /> Open .glb
          </button>
        )}
      </div>
    </header>
  );
}
