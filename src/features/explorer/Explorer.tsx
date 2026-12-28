"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import type { Bike, ComponentCategory, ComponentInfo } from "@/domain/types";
import { SPEC_STATUS_LABEL, approxDisplacement } from "@/domain/catalog";
import { CATEGORY_COLOR, CATEGORY_LABEL } from "@/domain/components";
import type { Problem } from "@/domain/problems";
import { AssistantChat } from "@/features/assistant/AssistantChat";
import { Icon, type IconName } from "@/components/Icon";
import { applyVisualState, disposeModel, type BuiltModel } from "./model";
import { loadAsset, loadGlbFile } from "./assets";
import { PartDetails } from "./PartDetails";
import { SymptomsList } from "./SymptomsPanel";
import type { CameraCommand, Hotspot, ViewName } from "./Scene";

const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <StageMessage text="Starting 3D engine" /> });

const HOTSPOT_PRIORITY = [
  "fuel-tank", "cylinder-head", "cylinder", "front-brake", "front-forks", "rear-shock", "chain", "cvt",
  "muffler", "headlamp", "radiator", "oil-cooler", "clutch", "air-filter", "seat", "front-wheel",
];
const PANEL_W = 400;

type Tab = "part" | "symptoms" | "ask";
/** An asset id from the catalogue, or "glb" for a file the user opened. */
type AssetChoice = string;

interface Props {
  bike: Bike;
  title: string;
  brandName: string;
  brandAccent?: string;
  components: ComponentInfo[];
  problems: Problem[];
}

const DESKTOP = "(min-width: 1024px)";
const subscribeMedia = (cb: () => void) => {
  const m = window.matchMedia(DESKTOP);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

export function Explorer({ bike, title, brandName, brandAccent, components, problems }: Props) {
  const search = useSearchParams();
  const byId = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);
  const isDesktop = useSyncExternalStore(subscribeMedia, () => window.matchMedia(DESKTOP).matches, () => true);

  // A bike with no mesh still works here: nothing loads until a file is opened.
  const [asset, setAsset] = useState<AssetChoice>(() => bike.assets[0]?.id ?? "none");
  const [model, setModel] = useState<BuiltModel | null>(null);
  const [status, setStatus] = useState<{ kind: "loading" | "ready" | "error"; text?: string }>({ kind: "loading" });
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<{ id: string | null; x: number; y: number; w: number }>({ id: null, x: 0, y: 0, w: 0 });
  const [xray, setXray] = useState(false);
  const [isolate, setIsolate] = useState(false);
  const [exploded, setExploded] = useState(false);
  // Off by default: selecting a part highlights it and leaves the bike solid.
  const [focusGhost, setFocusGhost] = useState(false);
  const [showHotspots, setShowHotspots] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [command, setCommand] = useState<CameraCommand | null>(null);
  const [tab, setTab] = useState<Tab>("part");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ComponentCategory | "all">("all");
  const [pendingAsk, setPendingAsk] = useState<{ q: string; n: number } | null>(null);
  // null = automatic (open on desktop, closed on phones)
  const [infoOpenPref, setInfoOpen] = useState<boolean | null>(null);
  const [partsOpen, setPartsOpen] = useState(false);
  const infoOpen = infoOpenPref ?? isDesktop;
  const viewportRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const cmdN = useRef(0);
  const glbInput = useRef<HTMLInputElement>(null);

  /* ---------- Load / build the model ---------- */
  // Reset loading UI when the asset changes ("adjust state on prop change" during render).
  const loadKey = `${bike.slug}:${asset}`;
  const [prevLoadKey, setPrevLoadKey] = useState(loadKey);
  if (prevLoadKey !== loadKey) {
    setPrevLoadKey(loadKey);
    if (asset !== "glb") {
      setStatus({ kind: "loading", text: "Loading the 3D model" });
      setSelected(null);
    }
  }

  useEffect(() => {
    if (asset === "glb") return; // a user's own file is loaded by the file input handler
    const chosen = bike.assets.find((a) => a.id === asset);
    if (!chosen) return; // nothing to load: the stage renders the empty-state message
    let cancelled = false;
    const ctrl = new AbortController();
    loadAsset(chosen, ctrl.signal)
      .then((m) => {
        if (cancelled) return disposeModel(m);
        setModel((old) => { disposeModel(old); return m; });
        setStatus({ kind: "ready" });
      })
      .catch((e) => !cancelled && setStatus({ kind: "error", text: e instanceof Error ? e.message : "Could not load the model." }));
    return () => { cancelled = true; ctrl.abort(); };
  }, [asset, bike]);

  useEffect(() => () => setModel((old) => { disposeModel(old); return null; }), []);

  const present = useMemo(() => new Set(model ? [...model.parts.keys()] : []), [model]);

  /* ---------- Visual state ---------- */
  useEffect(() => {
    if (!model) return;
    const cat = selected ? byId.get(selected)?.category : undefined;
    applyVisualState(model, {
      selected, hovered: hover.id, xray, isolate, focusGhost,
      highlightColor: cat ? CATEGORY_COLOR[cat] : "#ea580c",
    });
  }, [model, selected, hover.id, xray, isolate, focusGhost, byId]);

  const hotspots = useMemo<Hotspot[]>(() => {
    if (!model) return [];
    const out: Hotspot[] = [];
    for (const id of HOTSPOT_PRIORITY) {
      const nodes = model.parts.get(id);
      const info = byId.get(id);
      if (!nodes?.length || !info || model.internal.has(id)) continue;
      if (id === "cvt" && present.has("chain")) continue;
      if (id === "cylinder" && present.has("cylinder-head")) continue;
      const box = new THREE.Box3();
      nodes.forEach((n) => box.expandByObject(n));
      const c = box.getCenter(new THREE.Vector3());
      let position: THREE.Vector3, normal: THREE.Vector3;
      if (id === "fuel-tank" || id === "seat") { position = new THREE.Vector3(c.x, box.max.y + 0.02, c.z); normal = new THREE.Vector3(0, 1, 0.3).normalize(); }
      else if (id === "headlamp") { position = new THREE.Vector3(box.max.x + 0.02, c.y, c.z); normal = new THREE.Vector3(1, 0, 0); }
      else if (c.z < -0.03) { position = new THREE.Vector3(c.x, c.y, box.min.z - 0.02); normal = new THREE.Vector3(0, 0, -1); }
      else { position = new THREE.Vector3(c.x, c.y, box.max.z + 0.02); normal = new THREE.Vector3(0, 0, 1); }
      out.push({ id, label: info.name, index: out.length + 1, position, normal });
      if (out.length >= 9) break;
    }
    return out;
  }, [model, byId, present]);

  /* ---------- Actions ---------- */
  const focus = useCallback((id: string) => setCommand({ kind: "focus", id, n: ++cmdN.current }), []);
  const view = useCallback((v: ViewName) => { setAutoRotate(false); setCommand({ kind: "view", view: v, n: ++cmdN.current }); }, []);

  const select = useCallback((id: string | null, opts: { fly?: boolean; tab?: Tab } = {}) => {
    setSelected(id);
    setAutoRotate(false);
    if (id) {
      setTab(opts.tab ?? "part");
      setInfoOpen(true);
      if (!isDesktop) setPartsOpen(false);
      if (opts.fly !== false && present.has(id)) focus(id);
    }
  }, [focus, present, isDesktop]);

  // Deep link: /bikes/x?part=chain
  const deepLinked = useRef(false);
  useEffect(() => {
    const p = search.get("part");
    if (!deepLinked.current && p && model && byId.has(p)) {
      deepLinked.current = true;
      select(p);
    }
  }, [search, model, byId, select]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? "");
      if (typing) { if (e.key === "Escape") (e.target as HTMLElement).blur(); return; }
      if (e.key === "/") { e.preventDefault(); setPartsOpen(true); searchRef.current?.focus(); }
      else if (e.key === "Escape") { setSelected(null); setIsolate(false); setPartsOpen(false); }
      else if (e.key.toLowerCase() === "e") setExploded((v) => !v);
      else if (e.key.toLowerCase() === "x") setXray((v) => !v);
      else if (e.key.toLowerCase() === "i") setIsolate((v) => !v);
      else if (e.key.toLowerCase() === "r") view("three-quarter");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view]);

  /* ---------- Parts list ---------- */
  const q = query.trim().toLowerCase();
  const listed = components.filter(
    (c) => (category === "all" || c.category === category) && (!q || `${c.name} ${c.aka.join(" ")} ${CATEGORY_LABEL[c.category]}`.toLowerCase().includes(q)),
  );
  const grouped = new Map<ComponentCategory, ComponentInfo[]>();
  for (const c of listed) grouped.set(c.category, [...(grouped.get(c.category) ?? []), c]);
  const categories = [...new Set(components.map((c) => c.category))];
  const listVisible = partsOpen || q.length > 0;

  const sel = selected ? byId.get(selected) : undefined;
  const hoverInfo = hover.id ? byId.get(hover.id) : undefined;
  const extra = bike.assets.find((a) => a.id === asset);
  const noModel = asset !== "glb" && !extra;
  const isScooter = bike.type === "scooter";
  const starters = sel
    ? [`What does the ${sel.name.toLowerCase()} do?`, `How do I know the ${sel.name.toLowerCase()} is failing?`, `How should I maintain the ${sel.name.toLowerCase()}?`]
    : isScooter
      ? ["Why does my scooter shudder when pulling away?", "What should I check before a long ride?", "How do I ride safely in the monsoon?"]
      : ["How often should I lube the chain?", "Why is my mileage dropping?", "How do I ride downhill on a ghat road?"];

  const openInfo = (t: Tab) => { setTab(t); setInfoOpen(true); if (!isDesktop) setPartsOpen(false); };

  return (
    <div className="relative h-[calc(100dvh-4rem)] min-h-[600px] w-full overflow-hidden bg-stage">
      {/* ---------- 3D stage ---------- */}
      <div ref={viewportRef} className="absolute inset-0" onPointerLeave={() => setHover({ id: null, x: 0, y: 0, w: 0 })}>
        <Scene
          model={model}
          exploded={exploded}
          autoRotate={autoRotate}
          hotspots={hotspots}
          showHotspots={showHotspots}
          selected={selected}
          preferInternal={xray}
          command={command}
          insetRight={isDesktop && infoOpen ? PANEL_W + 24 : 0}
          insetLeft={isDesktop ? 370 : 0}
          lite={!isDesktop}
          onHover={(id, x, y) => {
            const r = viewportRef.current?.getBoundingClientRect();
            setHover(r ? { id, x: x - r.left, y: y - r.top, w: r.width } : { id, x: 0, y: 0, w: 0 });
          }}
          onSelect={(id) => select(id, { fly: true })}
          onUserInteract={() => setAutoRotate(false)}
        />
        {noModel && <StageMessage text="No 3D model is listed for this bike yet." error />}
        {status.kind === "loading" && <StageMessage text={status.text ?? "Loading"} />}
        {status.kind === "error" && <StageMessage text={status.text ?? "Could not load the model."} error />}
        {hoverInfo && hover.w > 0 && <HoverTip info={hoverInfo} x={hover.x} y={hover.y} width={hover.w} />}
      </div>

      {/* ---------- Title ---------- */}
      <div className="pointer-events-none absolute left-4 right-4 top-4 z-10 sm:left-8 sm:top-7 lg:right-auto lg:max-w-[560px]">
        <nav className="pointer-events-auto flex items-center gap-2 text-xs text-muted" aria-label="Breadcrumb">
          <Link href="/explore" className="inline-flex items-center gap-1.5 hover:text-ink"><Icon name="arrowLeft" size={14} /> All bikes</Link>
          <span className="text-faint">/</span>
          <Link href={`/brands/${bike.brand}`} className="hover:text-ink">{brandName}</Link>
        </nav>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: brandAccent ?? "var(--color-accent)" }}>{brandName}</p>
        <h1 className="display mt-1 text-[2.5rem] sm:text-6xl">{title}</h1>
        <p className="mt-2 text-sm text-muted">{bike.segment} · {approxDisplacement(bike.cc)} · {isScooter ? "Scooter" : "Motorcycle"}</p>
        <div className="pointer-events-auto mt-4 flex flex-wrap items-center gap-2">
          {bike.assets.length > 1 && (
            <div className="seg" role="group" aria-label="3D model">
              {bike.assets.map((a) => (
                <button key={a.id} aria-pressed={asset === a.id} onClick={() => setAsset(a.id)}>{a.label}</button>
              ))}
            </div>
          )}
          {asset === "glb" && bike.assets[0] ? (
            <button className="btn btn-sm" onClick={() => setAsset(bike.assets[0]!.id)}>Back to the {bike.model}</button>
          ) : (
            <button className="btn btn-sm" onClick={() => glbInput.current?.click()} title="Preview a .glb file on this stage. It stays in your browser.">
              <Icon name="upload" size={13} /> Preview a .glb
            </button>
          )}
          {extra && !extra.licence.clearedForPublic && (
            <span className="rounded-full bg-warn/10 px-2.5 py-1 text-[11px] font-medium text-warn" title={`${extra.licence.source}. Licence: ${extra.licence.licence}.`}>Private demo asset</span>
          )}
        </div>
        <input
          ref={glbInput}
          type="file"
          accept=".glb"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setStatus({ kind: "loading", text: "Opening your model" });
            try {
              const m = await loadGlbFile(f);
              setModel((old) => { disposeModel(old); return m; });
              setAsset("glb");
              setStatus({ kind: "ready", text: `${m.parts.size} parts mapped${m.unmapped ? `, ${m.unmapped} meshes not mapped` : ""}` });
            } catch {
              setStatus({ kind: "error", text: "Could not open that file. Use an uncompressed .glb." });
            }
            e.target.value = "";
          }}
        />
      </div>

      {/* ---------- Parts search (left on desktop, sheet on phones) ---------- */}
      <div
        className={`${partsOpen ? "flex" : "hidden"} fixed inset-x-2 bottom-[5.25rem] z-20 max-h-[62dvh] flex-col lg:absolute lg:inset-x-auto lg:bottom-28 lg:left-8 lg:top-[17.5rem] lg:flex lg:max-h-none lg:w-[320px]`}
      >
        <div className={`glass flex min-h-0 flex-col ${listVisible ? "flex-1" : ""}`}>
          <div className="relative flex items-center gap-2 px-4 py-3">
            <Icon name="search" size={16} className="shrink-0 text-faint" />
            <input
              ref={searchRef}
              className="w-full bg-transparent text-sm text-ink placeholder:text-faint focus:outline-none"
              placeholder="Search parts — chain, plug, shocker…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setPartsOpen(true)}
              onKeyDown={(e) => { if (e.key === "Enter" && listed[0]) select(listed[0].id); }}
              autoComplete="off"
              aria-label="Search parts"
            />
            {listVisible ? (
              <button className="text-faint hover:text-ink" aria-label="Close parts list" onClick={() => { setPartsOpen(false); setQuery(""); }}><Icon name="close" size={16} /></button>
            ) : (
              <span className="kbd hidden lg:inline">/</span>
            )}
          </div>
          {!listVisible && (
            <button className="border-t border-ink/[0.06] px-4 py-2.5 text-left text-xs text-muted hover:text-ink" onClick={() => setPartsOpen(true)}>
              Browse all {components.length} parts →
            </button>
          )}
          {listVisible && (
            <>
              <div className="scroll-thin flex gap-1.5 overflow-x-auto border-t border-ink/[0.06] px-3 py-2.5">
                <button className={`chip shrink-0 ${category === "all" ? "chip-on" : ""}`} onClick={() => setCategory("all")}>All</button>
                {categories.map((c) => (
                  <button key={c} className={`chip shrink-0 ${category === c ? "chip-on" : ""}`} onClick={() => setCategory(c)}>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: CATEGORY_COLOR[c] }} />
                    {CATEGORY_LABEL[c]}
                  </button>
                ))}
              </div>
              <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                {[...grouped.entries()].map(([cat, items]) => (
                  <div key={cat} className="mt-2">
                    <p className="label px-2 py-1.5">{CATEGORY_LABEL[cat]}</p>
                    {items.map((c) => {
                      const inModel = present.has(c.id);
                      return (
                        <button
                          key={c.id}
                          onClick={() => select(c.id)}
                          onMouseEnter={() => inModel && setHover({ id: c.id, x: 0, y: 0, w: 0 })}
                          onMouseLeave={() => setHover({ id: null, x: 0, y: 0, w: 0 })}
                          className={`group flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left text-sm transition ${selected === c.id ? "bg-ink/[0.08] text-ink" : "text-ink/85 hover:bg-ink/[0.05]"}`}
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: inModel ? CATEGORY_COLOR[c.category] : "transparent", boxShadow: inModel ? undefined : "inset 0 0 0 1px #636a78" }} />
                          <span className="flex-1">{c.name}</span>
                          {!inModel && <span className="text-[10px] text-faint" title="Not modelled separately in this 3D model">info only</span>}
                        </button>
                      );
                    })}
                  </div>
                ))}
                {!listed.length && <p className="px-3 py-4 text-sm text-muted">No part matches “{query}”. Try Symptoms, or ask the AI.</p>}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ---------- Details panel (right on desktop, sheet on phones) ---------- */}
      {infoOpen && (
        <aside
          className="glass slide-in fixed inset-x-2 bottom-[5.25rem] z-20 flex max-h-[68dvh] flex-col lg:absolute lg:inset-x-auto lg:bottom-6 lg:right-6 lg:top-6 lg:max-h-none"
          style={isDesktop ? { width: PANEL_W } : undefined}
          aria-label="Details"
        >
          <div className="flex items-center gap-2 border-b border-ink/[0.06] p-2">
            <div className="seg flex-1 border-0 bg-transparent p-0" role="tablist">
              {([["part", sel ? "Part" : "Overview"], ["symptoms", "Symptoms"], ["ask", "Ask AI"]] as [Tab, string][]).map(([t, label]) => (
                <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="flex-1">{label}</button>
              ))}
            </div>
            <button className="icon-btn h-9 min-w-9 px-0" aria-label="Close details" onClick={() => setInfoOpen(false)}><Icon name="close" size={16} /></button>
          </div>
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-5">
            {tab === "part" && (sel ? (
              <PartDetails
                info={sel}
                inModel={present.has(sel.id)}
                problems={problems.filter((p) => p.components.includes(sel.id))}
                focusGhost={focusGhost}
                setFocusGhost={setFocusGhost}
                onBack={() => setSelected(null)}
                onFocus={() => focus(sel.id)}
                onAsk={() => { setTab("ask"); setPendingAsk({ q: `What should I know about the ${sel.name.toLowerCase()} on my bike?`, n: Date.now() }); }}
                onSymptom={() => setTab("symptoms")}
                brand={bike.brand}
              />
            ) : (
              <Overview bike={bike} assetNote={extra?.accuracy} statusNote={status.kind === "ready" ? status.text : undefined} mappedCount={present.size} onTab={setTab} />
            ))}
            {tab === "symptoms" && <SymptomsList problems={problems} byId={byId} onShow={(id) => select(id)} selected={selected} />}
            <div className={tab === "ask" ? "block" : "hidden"}>
              <AssistantChat bikeSlug={bike.slug} bikeName={title} componentId={selected} starters={starters} onShowComponent={(id) => select(id)} pending={pendingAsk} compact />
            </div>
          </div>
        </aside>
      )}

      {/* ---------- Dock ---------- */}
      <div className="absolute bottom-4 left-1/2 z-30 w-max max-w-[calc(100%-1rem)] -translate-x-1/2 lg:bottom-6" style={isDesktop ? { marginLeft: (370 - (infoOpen ? PANEL_W + 24 : 0)) / 2 } : undefined}>
        <div className="glass scroll-thin flex items-center gap-0.5 overflow-x-auto rounded-full p-1.5">
          <DockBtn icon="list" label="Parts" on={partsOpen} onClick={() => { setPartsOpen((v) => !v); if (!isDesktop) setInfoOpen(false); }} className="lg:hidden" />
          <DockBtn icon="orbit" label="¾ view" onClick={() => view("three-quarter")} />
          <DockBtn icon="side" label="Side" onClick={() => view("right")} />
          <DockBtn icon="front" label="Front" onClick={() => view("front")} className="max-lg:hidden" />
          <DockBtn icon="top" label="Top" onClick={() => view("top")} className="max-lg:hidden" />
          <span className="mx-1 h-6 w-px shrink-0 bg-ink/10" />
          <DockBtn icon="explode" label="Explode" k="E" on={exploded} onClick={() => setExploded((v) => !v)} />
          <DockBtn icon="xray" label="X-ray" k="X" on={xray} onClick={() => setXray((v) => !v)} />
          <DockBtn icon="isolate" label="Isolate" k="I" on={isolate} disabled={!selected} onClick={() => setIsolate((v) => !v)} />
          <DockBtn icon="tag" label="Labels" on={showHotspots} onClick={() => setShowHotspots((v) => !v)} className="max-lg:hidden" />
          <DockBtn icon="spin" label="Spin" on={autoRotate} onClick={() => setAutoRotate((v) => !v)} />
          {!infoOpen && (
            <>
              <span className="mx-1 h-6 w-px shrink-0 bg-ink/10" />
              <DockBtn icon="info" label="Details" onClick={() => openInfo("part")} showLabel />
            </>
          )}
        </div>
      </div>
      <p className="pointer-events-none absolute bottom-7 left-8 hidden text-[11px] text-faint xl:block">Drag to orbit · scroll to zoom · click any part</p>
    </div>
  );
}

/* ---------------- Sub-components ---------------- */

function DockBtn({ icon, label, onClick, on, disabled, k, className = "", showLabel }: { icon: IconName; label: string; onClick: () => void; on?: boolean; disabled?: boolean; k?: string; className?: string; showLabel?: boolean }) {
  return (
    <button
      className={`icon-btn group relative shrink-0 ${showLabel ? "" : "px-0"} ${className}`}
      aria-pressed={on === undefined ? undefined : on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} size={18} />
      {showLabel && <span className="max-lg:hidden">{label}</span>}
      {!showLabel && (
        <span className="pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[11px] text-white opacity-0 transition group-hover:opacity-100 lg:block">
          {label}{k && <span className="ml-1.5 text-white/50">{k}</span>}
        </span>
      )}
    </button>
  );
}

function StageMessage({ text, error }: { text: string; error?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
      <div className={`flex items-center gap-3 rounded-full px-5 py-2.5 text-sm backdrop-blur-xl ${error ? "bg-danger/15 text-danger" : "bg-white/85 text-muted shadow-sm"}`}>
        {!error && <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/70 border-t-transparent" />}
        {text}
      </div>
    </div>
  );
}

function HoverTip({ info, x, y, width }: { info: ComponentInfo; x: number; y: number; width: number }) {
  return (
    <div className="pointer-events-none absolute z-30 rounded-xl border border-ink/[0.08] bg-white/95 px-3 py-2 shadow-[0_10px_30px_-10px_rgba(22,23,27,0.3)] backdrop-blur-xl" style={{ left: Math.max(4, Math.min(x + 16, width - 200)), top: y + 16 }}>
      <p className="text-sm font-medium text-ink">{info.name}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: CATEGORY_COLOR[info.category] }} />
        {CATEGORY_LABEL[info.category]} · click to learn
      </p>
    </div>
  );
}

function Overview({ bike, assetNote, statusNote, mappedCount, onTab }: { bike: Bike; assetNote?: string; statusNote?: string; mappedCount: number; onTab: (t: Tab) => void }) {
  return (
    <div className="rise">
      <p className="text-[15px] leading-relaxed text-ink/90">{bike.tagline}</p>
      <div className="mt-6 flex items-center justify-between">
        <h3 className="label">Key specs</h3>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${bike.specStatus === "illustrative" ? "bg-ink/[0.05] text-muted" : "bg-warn/10 text-warn"}`}
          title={bike.specSource}
        >
          {SPEC_STATUS_LABEL[bike.specStatus]}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-ink/[0.06]">
        {bike.specs.map((s) => (
          <div key={s.label} className="bg-white p-3.5">
            <dt className="text-[11px] text-faint">{s.label}</dt>
            <dd className="mt-1 text-sm font-medium leading-snug text-ink">{s.value}</dd>
          </div>
        ))}
        {bike.specs.length % 2 === 1 && <div className="bg-white" aria-hidden="true" />}
      </dl>
      <p className="mt-2 text-[11px] leading-snug text-faint">{bike.specSource} Use your owner&apos;s manual for anything you work on.</p>

      <div className="mt-6 grid grid-cols-2 gap-2">
        <button className="rounded-2xl bg-ink/[0.04] p-4 text-left transition hover:bg-ink/[0.07]" onClick={() => onTab("symptoms")}>
          <Icon name="alert" className="text-warn" />
          <p className="mt-3 text-sm font-medium">Something wrong?</p>
          <p className="mt-0.5 text-xs text-muted">Pick a symptom</p>
        </button>
        <button className="rounded-2xl bg-ink/[0.04] p-4 text-left transition hover:bg-ink/[0.07]" onClick={() => onTab("ask")}>
          <Icon name="spark" className="text-accent" />
          <p className="mt-3 text-sm font-medium">Ask the AI</p>
          <p className="mt-0.5 text-xs text-muted">Faults, riding, care</p>
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/garage?add=${bike.slug}`} className="btn btn-sm">
          <Icon name="wrench" size={14} /> Add to My Garage
        </Link>
        <Link href={`/workshops?brand=${bike.brand}`} className="btn btn-sm">
          <Icon name="pin" size={14} /> Workshops
        </Link>
      </div>

      {(bike.distributor || bike.nepalNotes) && (
        <div className="mt-5 rounded-2xl bg-ink/[0.03] p-3.5 text-xs leading-relaxed text-muted">
          {bike.distributor && <p><strong className="font-medium text-ink">Nepal distributor:</strong> {bike.distributor}</p>}
          {bike.nepalNotes && <p className={bike.distributor ? "mt-1.5" : ""}>{bike.nepalNotes}</p>}
        </div>
      )}

      <div className="mt-6 border-t border-ink/[0.06] pt-5 text-xs leading-relaxed text-muted">
        <h3 className="label mb-2">About this 3D model</h3>
        {assetNote ?? "A file you opened. It is shown only in this browser and is not uploaded. Parts are clickable when its meshes use pangre's part names."}
        <p className="mt-2 text-faint">{mappedCount} parts are clickable{statusNote ? ` · ${statusNote}` : ""}.</p>
      </div>
    </div>
  );
}


