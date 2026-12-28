import Link from "next/link";
import type { ComponentInfo } from "@/domain/types";
import { CATEGORY_COLOR, CATEGORY_LABEL } from "@/domain/components";
import type { Problem } from "@/domain/problems";
import { Icon } from "@/components/Icon";

const SAFETY = {
  critical: { label: "Safety-critical", cls: "bg-danger/12 text-danger" },
  important: { label: "Important", cls: "bg-warn/12 text-warn" },
  routine: { label: "Routine care", cls: "bg-ok/12 text-ok" },
} as const;

export function Section({ title, children, accent }: { title: string; children: React.ReactNode; accent?: "warn" | "ok" }) {
  const dot = accent === "warn" ? "bg-warn" : accent === "ok" ? "bg-ok" : "bg-ink/40";
  return (
    <section>
      <h3 className="label flex items-center gap-2"><span className={`h-1.5 w-1.5 rounded-full ${dot}`} />{title}</h3>
      <div className="mt-2 text-sm leading-relaxed text-ink/85">{children}</div>
    </section>
  );
}

/**
 * Everything known about one part. Used by the 3D studio's details panel and by
 * the record page of a bike whose mesh is pending, so the only difference is
 * whether a part can be highlighted on a model.
 */
export function PartDetails({ info, inModel, problems, brand, onBack, onFocus, onAsk, onSymptom, focusGhost, setFocusGhost }: {
  info: ComponentInfo;
  inModel: boolean;
  problems: Problem[];
  brand: string;
  onBack?: () => void;
  onFocus?: () => void;
  onAsk: () => void;
  onSymptom: () => void;
  focusGhost?: boolean;
  setFocusGhost?: (v: boolean) => void;
}) {
  const showGhostToggle = focusGhost !== undefined && setFocusGhost !== undefined;
  return (
    <div key={info.id} className="rise">
      {onBack && (
        <button onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink">
          <Icon name="arrowLeft" size={14} /> Overview
        </button>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: CATEGORY_COLOR[info.category] }}>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: CATEGORY_COLOR[info.category] }} />
          {CATEGORY_LABEL[info.category]}
        </span>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${SAFETY[info.safety].cls}`}>{SAFETY[info.safety].label}</span>
      </div>
      <h2 className="display mt-2 text-3xl">{info.name}</h2>
      <p className="mt-2 text-sm text-muted">Also called <span className="text-ink/80">{info.aka.join(", ")}</span></p>
      <p className="mt-5 text-[15px] leading-relaxed text-ink/90">{info.what}</p>
      {!inModel && (
        <p className="mt-4 rounded-xl bg-ink/[0.04] p-3 text-xs leading-relaxed text-muted">
          This part isn&apos;t a separate piece in the loaded 3D model, so it can&apos;t be highlighted. Everything below still applies.
        </p>
      )}

      <div className="mt-6 space-y-5">
        <Section title="How it works">{info.how}</Section>
        <Section title="When it goes wrong" accent="warn">{info.failure}</Section>
        <Section title="Symptoms to watch for">
          <ul className="space-y-1.5">{info.symptoms.map((s) => <li key={s} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-faint" />{s}</li>)}</ul>
        </Section>
        <Section title="Care" accent="ok">{info.care}</Section>
        {problems.length > 0 && (
          <Section title="Related problems">
            <div className="flex flex-wrap gap-1.5">{problems.map((p) => <button key={p.id} className="chip" onClick={onSymptom}>{p.title}</button>)}</div>
          </Section>
        )}
      </div>

      <div className={`mt-7 grid gap-2 ${onFocus ? "grid-cols-2" : "grid-cols-1"}`}>
        <button className="btn btn-primary col-span-full" onClick={onAsk}><Icon name="spark" size={16} /> Ask AI about this part</button>
        {onFocus && <button className="btn btn-sm" onClick={onFocus}>Zoom to part</button>}
        <Link className="btn btn-sm" href={`/workshops?brand=${brand}`}><Icon name="pin" size={14} /> Workshops</Link>
      </div>

      {showGhostToggle && (
        <label className="mt-5 flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={focusGhost} onChange={(e) => setFocusGhost(e.target.checked)} className="accent-[#16171b]" />
          Fade the rest of the bike when a part is selected
        </label>
      )}
      <p className="mt-5 border-t border-ink/[0.06] pt-4 text-xs leading-relaxed text-faint">
        Spare-part listings with verified part numbers are on the roadmap. pangre doesn&apos;t show prices or part numbers until they&apos;re confirmed.
      </p>
    </div>
  );
}
