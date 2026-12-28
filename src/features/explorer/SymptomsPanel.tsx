"use client";

import { useState } from "react";
import type { ComponentInfo } from "@/domain/types";
import { URGENCY_LABEL, type Problem } from "@/domain/problems";

const TONE = { stop: "bg-danger/12 text-danger", soon: "bg-warn/12 text-warn", plan: "bg-ok/12 text-ok" } as const;

/**
 * Symptom list: one stored problem expanded at a time, with the rider's checks,
 * the advice, and buttons that jump to the parts involved in it.
 */
export function SymptomsList({ problems, byId, onShow, selected }: {
  problems: Problem[];
  byId: Map<string, ComponentInfo>;
  onShow: (id: string) => void;
  selected: string | null;
}) {
  const [open, setOpen] = useState<string | null>(selected ? problems.find((p) => p.components.includes(selected))?.id ?? null : null);
  return (
    <div className="rise">
      <p className="mb-4 text-sm text-muted">What is your bike doing? Pick the closest symptom.</p>
      <div className="divide-y divide-ink/[0.06] overflow-hidden rounded-2xl bg-ink/[0.03]">
        {problems.map((p) => (
          <div key={p.id}>
            <button
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm hover:bg-ink/[0.03]"
              onClick={() => setOpen(open === p.id ? null : p.id)}
              aria-expanded={open === p.id}
            >
              <span className="font-medium">{p.title}</span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE[p.urgency]}`}>{URGENCY_LABEL[p.urgency]}</span>
            </button>
            {open === p.id && (
              <div className="space-y-3 px-4 pb-4 text-sm">
                <ul className="space-y-1.5 text-ink/85">{p.checks.map((c) => <li key={c} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-faint" />{c}</li>)}</ul>
                <p className="font-medium text-ink">{p.advice}</p>
                <div className="flex flex-wrap gap-1.5">
                  {p.components.filter((id) => byId.has(id)).map((id) => (
                    <button key={id} className="chip" onClick={() => onShow(id)}>Show {byId.get(id)!.name.toLowerCase()}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
