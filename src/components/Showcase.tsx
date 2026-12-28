"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Bike } from "@/domain/types";
import { disposeModel, type BuiltModel } from "@/features/explorer/model";
import { loadAsset } from "@/features/explorer/assets";

const Scene = dynamic(() => import("@/features/explorer/Scene"), { ssr: false });

const noop = () => {};
const noopSubscribe = () => noop;
const DESKTOP = "(min-width: 1024px)";
const subscribeMedia = (cb: () => void) => {
  const m = window.matchMedia(DESKTOP);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * Background 3D stage for the home hero. Non-interactive (no part picking),
 * slowly rotating, shifted right so the headline has room on desktop.
 *
 * Bikes without a mesh never mount a stage: there is nothing to rotate, so the
 * poster (or a flat panel) stands in.
 */
export function HeroStage({ bike }: { bike: Bike }) {
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const isDesktop = useSyncExternalStore(subscribeMedia, () => window.matchMedia(DESKTOP).matches, () => true);
  const [model, setModel] = useState<BuiltModel | null>(null);
  const asset = bike.assets[0];

  useEffect(() => {
    if (!isClient || !asset) return;
    const ctrl = new AbortController();
    loadAsset(asset, ctrl.signal)
      .then((m) => {
        if (ctrl.signal.aborted) return disposeModel(m);
        setModel((old) => { disposeModel(old); return m; });
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [asset, isClient]);
  useEffect(() => () => setModel((old) => { disposeModel(old); return null; }), []);

  if (!asset) return <div className="absolute inset-0 bg-stage" aria-hidden="true" />;

  return (
    <div className="absolute inset-0">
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
        onSelect={noop}
        onUserInteract={noop}
        interactive={false}
        insetLeft={isDesktop ? 560 : 0}
        lite={!isDesktop}
      />
      {!model && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center lg:pl-[560px]">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-ink/70 border-t-transparent" />
        </div>
      )}
    </div>
  );
}
