"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Bike, ComponentCategory, ComponentInfo, RecordTab } from "@/domain/types";
import { referenceModelSlug } from "@/domain/catalog";
import { CATEGORY_COLOR, CATEGORY_LABEL } from "@/domain/components";
import type { Problem } from "@/domain/problems";
import { AssistantChat } from "@/features/assistant/AssistantChat";
import { disposeModel, type BuiltModel } from "@/features/explorer/model";
import { loadGlbFile } from "@/features/explorer/assets";
import { PartDetails } from "@/features/explorer/PartDetails";
import { SymptomsList } from "@/features/explorer/SymptomsPanel";
import { Icon } from "@/components/Icon";
import { RecordMasthead, type ViewerSummary } from "./RecordMasthead";
import { SpecLedger } from "./SpecLedger";
import { PartIndex } from "./PartIndex";
import { InlineViewer } from "./InlineViewer";

interface Props {
  bike: Bike;
  title: string;
  brandName: string;
  brandAccent?: string;
  components: ComponentInfo[];
  problems: Problem[];
}

const TABS: { id: RecordTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "parts", label: "Parts" },
  { id: "symptoms", label: "Symptoms" },
  { id: "ask", label: "Ask AI" },
];

const STARTERS = ["How often should I change the engine oil?", "What should I check before a long ride?", "How do I ride safely in the monsoon?"];

/**
 * The page for a bike whose 3D mesh has not been sourced yet. It is deliberately
 * a document, not an empty stage: the parts, symptoms and assistant are the same
 * ones the 3D studio uses, and a rider can drop in their own .glb to get a model.
 */
export function VehicleRecord({ bike, title, brandName, brandAccent, components, problems }: Props) {
  const search = useSearchParams();
  const router = useRouter();
  const byId = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);

  const [tab, setTab] = useState<RecordTab>("overview");
  const [selected, setSelected] = useState<string | null>(null);
  const [missingPart, setMissingPart] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ComponentCategory | "all">("all");
  const [pendingAsk, setPendingAsk] = useState<{ q: string; n: number } | null>(null);
  const [status, setStatus] = useState<ViewerSummary>({ kind: "none" });
  const [model, setModelState] = useState<BuiltModel | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const setModel = useCallback((next: BuiltModel | null) => {
    setModelState((old) => {
      if (old && old !== next) disposeModel(old);
      return next;
    });
  }, []);
  useEffect(() => () => setModelState((old) => { if (old) disposeModel(old); return null; }), []);

  const present = useMemo(() => new Set(model ? [...model.parts.keys()] : []), [model]);

  /* ---------- Deep link: /bikes/x?part=chain ---------- */
  // Adjusting state while rendering, keyed on the URL value, instead of an effect.
  const partParam = search.get("part");
  const [seenPart, setSeenPart] = useState<string | null>(null);
  if (partParam !== seenPart) {
    setSeenPart(partParam);
    if (partParam) {
      if (byId.has(partParam)) {
        setSelected(partParam);
        setMissingPart(null);
        setTab("parts");
      } else {
        setMissingPart(partParam);
      }
    }
  }

  const select = useCallback((id: string) => {
    setSelected(id);
    setMissingPart(null);
    setTab("parts");
    const params = new URLSearchParams(search.toString());
    params.set("part", id);
    router.replace(`/bikes/${bike.slug}?${params.toString()}`, { scroll: false });
  }, [bike.slug, router, search]);

  const openInfo = (next: RecordTab) => {
    setTab(next);
  };

  /* ---------- Opening the rider's own file ---------- */
  const openFile = () => fileInput.current?.click();

  const onFile = async (file: File) => {
    setStatus({ kind: "loading", fileName: file.name });
    try {
      const loaded = await loadGlbFile(file);
      setModel(loaded);
      setStatus({ kind: "ready", fileName: file.name, mapped: loaded.parts.size, unmapped: loaded.unmapped });
    } catch {
      setStatus({ kind: "error", fileName: file.name, message: "That file didn't open. Use an uncompressed binary .glb." });
    }
  };

  const closeModel = () => {
    setModel(null);
    setStatus({ kind: "none" });
  };

  /* ---------- Parts list ---------- */
  const text = query.trim().toLowerCase();
  const listed = components.filter(
    (c) => (category === "all" || c.category === category) && (!text || `${c.name} ${c.aka.join(" ")} ${CATEGORY_LABEL[c.category]}`.toLowerCase().includes(text)),
  );
  const categories = [...new Set(components.map((c) => c.category))];
  const sel = selected ? byId.get(selected) : undefined;

  return (
    <div className="container-x pb-16 pt-8">
      <RecordMasthead
        bike={bike}
        title={title}
        brandName={brandName}
        brandAccent={brandAccent}
        viewer={status}
        onOpenFile={openFile}
        onCloseModel={closeModel}
      />
      <input
        ref={fileInput}
        type="file"
        accept=".glb,model/gltf-binary"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void onFile(file);
          e.target.value = "";
        }}
      />

      {model && <div className="mt-8"><InlineViewer model={model} onPick={select} onClose={closeModel} /></div>}

      <div className={`grid items-start gap-8 ${model ? "" : "mt-8"} lg:grid-cols-[minmax(0,1fr)_340px]`}>
        <div className="min-w-0">
          <div className="seg inline-flex" role="tablist" aria-label="Bike record">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
          </div>

          <div className="mt-6" role="tabpanel">
            {tab === "overview" && (
              <div className="rise">
                <p className="max-w-2xl text-[15px] leading-relaxed text-ink/90">{bike.tagline}</p>
                {bike.nepalNotes && (
                  <p className="mt-4 max-w-2xl rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm leading-relaxed text-muted">
                    <span className="font-medium text-ink">Nepal variant: </span>
                    {bike.nepalNotes}
                  </p>
                )}
                <p className="mt-4 text-sm text-muted">
                  {components.length} parts are filtered for this {bike.cooling}-cooled {bike.type === "scooter" ? "scooter" : "motorcycle"}. Pick one to read what it does,
                  how it fails, and the words a Nepali mechanic will use for it.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">Want to inspect parts in 3D right now?</p>
                    <p className="text-xs text-muted">Open the closest freely licensed generic {bike.type} shape while a dedicated {bike.model} mesh is pending.</p>
                  </div>
                  <Link href={`/bikes/${referenceModelSlug(bike)}`} className="btn btn-sm shrink-0">
                    <Icon name="orbit" size={14} /> Open generic 3D
                  </Link>
                </div>
                <div className="mt-7">
                  <PartIndex components={components} onPick={select} />
                </div>
              </div>
            )}

            {tab === "parts" && (
              <div className="rise grid gap-6 md:grid-cols-[232px_minmax(0,1fr)]">
                <div>
                  <div className="relative">
                    <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                    <input
                      className="input pl-9"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search parts"
                      aria-label="Search parts"
                      type="search"
                      autoComplete="off"
                    />
                  </div>
                  <label className="sr-only" htmlFor="part-category">Category</label>
                  <select
                    id="part-category"
                    className="input mt-2 cursor-pointer py-2 text-[13px]"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ComponentCategory | "all")}
                  >
                    <option value="all">All {components.length} parts</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>
                    ))}
                  </select>

                  <ul className="scroll-thin mt-3 max-h-[26rem] divide-y divide-ink/[0.06] overflow-y-auto rounded-2xl bg-ink/[0.03]">
                    {listed.map((c) => {
                      const onModel = present.has(c.id);
                      return (
                        <li key={c.id}>
                          <button
                            onClick={() => select(c.id)}
                            className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm transition ${selected === c.id ? "bg-surface-3 text-ink" : "text-ink/85 hover:bg-ink/[0.04]"}`}
                          >
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ background: onModel ? CATEGORY_COLOR[c.category] : "transparent", boxShadow: onModel ? undefined : "inset 0 0 0 1px #8a8f98" }}
                              aria-hidden="true"
                            />
                            <span className="flex-1">{c.name}</span>
                          </button>
                        </li>
                      );
                    })}
                    {!listed.length && (
                      <li className="px-3 py-4 text-sm text-muted">
                        No part matches “{query}”.{" "}
                        <button className="font-medium text-accent underline-offset-4 hover:underline" onClick={() => { setQuery(""); setCategory("all"); }}>
                          Clear search
                        </button>
                      </li>
                    )}
                  </ul>
                  <p className="mt-2 text-[11px] leading-relaxed text-faint">
                    <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: "transparent", boxShadow: "inset 0 0 0 1px #8a8f98" }} />
                    Hollow dot: info only. Open your own .glb to see which parts your file maps to.
                  </p>
                </div>

                <div className="min-w-0">
                  {missingPart && (
                    <p className="mb-4 rounded-xl bg-warn/10 p-3 text-xs leading-relaxed text-warn">
                      “{missingPart}” isn&apos;t a part listed for this bike.{" "}
                      <button className="font-medium underline underline-offset-4" onClick={() => setMissingPart(null)}>Show the part list</button>
                    </p>
                  )}
                  {sel ? (
                    <PartDetails
                      info={sel}
                      inModel={present.has(sel.id)}
                      problems={problems.filter((p) => p.components.includes(sel.id))}
                      brand={bike.brand}
                      onAsk={() => {
                        setTab("ask");
                        setPendingAsk({ q: `What should I know about the ${sel.name.toLowerCase()} on my bike?`, n: Date.now() });
                      }}
                      onSymptom={() => openInfo("symptoms")}
                    />
                  ) : (
                    <div className="rounded-[22px] border border-line bg-surface-2 p-6">
                      <p className="text-sm text-muted">Pick a part from the list to read what it does and how it fails.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "symptoms" && <SymptomsList problems={problems} byId={byId} onShow={select} selected={selected} />}

            <div className={tab === "ask" ? "block" : "hidden"}>
              <AssistantChat
                bikeSlug={bike.slug}
                bikeName={title}
                componentId={selected}
                starters={STARTERS}
                onShowComponent={select}
                pending={pendingAsk}
                compact
              />
            </div>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="card p-5">
            <SpecLedger bike={bike} />
            <div className="mt-5 grid gap-2 border-t border-ink/[0.06] pt-5">
              <button className="btn btn-sm justify-start" onClick={() => setTab("ask")}>
                <Icon name="spark" size={14} className="text-accent" /> Ask about this bike
              </button>
              <Link className="btn btn-sm justify-start" href={`/workshops?brand=${bike.brand}`}>
                <Icon name="pin" size={14} /> Workshops nearby
              </Link>
              <Link className="btn btn-sm justify-start" href={`/garage?add=${bike.slug}`}>
                <Icon name="wrench" size={14} /> Add to My Garage
              </Link>
              {status.kind !== "ready" && (
                <button className="btn btn-sm justify-start" onClick={openFile}>
                  <Icon name="upload" size={14} /> Open your own .glb
                </button>
              )}
            </div>
          </div>
          <p className="mt-3 px-1 text-[11px] leading-relaxed text-faint">
            A .glb you open stays in this browser. It is never uploaded, and it is not added to the catalogue.
          </p>
        </aside>
      </div>
    </div>
  );
}
