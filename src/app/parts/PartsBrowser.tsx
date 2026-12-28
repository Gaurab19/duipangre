"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ComponentCategory, ComponentInfo } from "@/domain/types";
import { CATEGORY_COLOR, CATEGORY_LABEL } from "@/domain/components";
import { demoBikeSlug } from "@/domain/catalog";

export function PartsBrowser({ components }: { components: ComponentInfo[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<ComponentCategory | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const cats = [...new Set(components.map((c) => c.category))];
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return components.filter((c) => (cat === "all" || c.category === cat) && (!s || `${c.name} ${c.aka.join(" ")} ${c.what}`.toLowerCase().includes(s)));
  }, [components, q, cat]);

  return (
    <div className="mt-8">
      <input className="input max-w-md" placeholder='Try "mobil", "shocker", "self", "chain set"' value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search parts" />
      <div className="scroll-thin mt-3 flex gap-1.5 overflow-x-auto pb-1">
        <button className={`chip shrink-0 ${cat === "all" ? "chip-on" : ""}`} onClick={() => setCat("all")}>All</button>
        {cats.map((c) => (
          <button key={c} className={`chip shrink-0 ${cat === c ? "chip-on" : ""}`} onClick={() => setCat(c)}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: CATEGORY_COLOR[c] }} />{CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>
      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((c) => {
          const isOpen = open === c.id;
          return (
            <article key={c.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: CATEGORY_COLOR[c.category] }}>{CATEGORY_LABEL[c.category]}</p>
                  <h2 className="mt-1 text-lg font-semibold">{c.name}</h2>
                </div>
                {c.safety === "critical" && <span className="badge shrink-0 bg-danger/15 text-danger">Safety-critical</span>}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">{c.what}</p>
              <p className="mt-2 text-xs text-faint">Also called: {c.aka.join(", ")}</p>
              {isOpen && (
                <div className="mt-4 space-y-3 border-t border-line pt-4 text-sm">
                  <p><span className="text-faint">How it works · </span>{c.how}</p>
                  <p><span className="text-faint">When it fails · </span>{c.failure}</p>
                  <p><span className="text-faint">Watch for · </span>{c.symptoms.join(", ")}</p>
                  <p><span className="text-faint">Care · </span>{c.care}</p>
                </div>
              )}
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <button className="btn btn-sm" onClick={() => setOpen(isOpen ? null : c.id)} aria-expanded={isOpen}>{isOpen ? "Less" : "More"}</button>
                <Link className="btn btn-sm" href={`/bikes/${demoBikeSlug(c.only ?? "motorcycle")}?part=${c.id}`}>See it in 3D</Link>
              </div>
            </article>
          );
        })}
      </div>
      {!list.length && <p className="mt-10 text-center text-muted">Nothing matches “{q}”. Try the AI assistant.</p>}
    </div>
  );
}
