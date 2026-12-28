"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import type { BuiltModel } from "@/features/explorer/model";
import { Icon } from "@/components/Icon";

const Scene = dynamic(() => import("@/features/explorer/Scene"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-ink/70 border-t-transparent" aria-hidden="true" />
    </div>
  ),
});

const DESKTOP = "(min-width: 1024px)";
const subscribeMedia = (cb: () => void) => {
  const m = window.matchMedia(DESKTOP);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const noop = () => {};

/**
 * Shows a model the rider opened themselves. Parts stay clickable when the file
 * uses pangre's part names, so picking a mesh selects the matching part record.
 */
export function InlineViewer({ model, onPick, onClose }: { model: BuiltModel; onPick: (id: string) => void; onClose: () => void }) {
  const isDesktop = useSyncExternalStore(subscribeMedia, () => window.matchMedia(DESKTOP).matches, () => true);

  return (
    <section className="relative mb-8 overflow-hidden rounded-[22px] border border-line bg-stage" aria-label="Your 3D model">
      <div className="relative aspect-[16/9] max-h-[520px] w-full">
        <Scene
          model={model}
          exploded={false}
          autoRotate
          hotspots={[]}
          showHotspots={false}
          selected={null}
          preferInternal={false}
          command={null}
          onHover={noop}
          onSelect={(id) => { if (id) onPick(id); }}
          onUserInteract={noop}
          insetLeft={0}
          insetRight={0}
          lite={!isDesktop}
        />
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
        <p className="pointer-events-none rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-medium text-muted backdrop-blur-xl">
          Your file · click a part to read about it
        </p>
        <button className="btn btn-sm pointer-events-auto bg-white/85 backdrop-blur-xl" onClick={onClose}>
          <Icon name="close" size={14} /> Close model
        </button>
      </div>
    </section>
  );
}
