"use client";

import { useEffect, useRef, useState } from "react";
import { getComponent } from "@/domain/components";
import type { AssistantAnswer } from "./schema";

type Turn =
  | { role: "user"; text: string }
  | { role: "assistant"; answer: AssistantAnswer & { mode: "ai" | "offline"; sourceTitles: Record<string, string> }; notice?: string }
  | { role: "error"; text: string };

const SAFETY: Record<AssistantAnswer["safetyLevel"], { label: string; cls: string }> = {
  info: { label: "General info", cls: "bg-info/15 text-info" },
  caution: { label: "Use caution", cls: "bg-warn/15 text-warn" },
  "stop-riding": { label: "Stop riding — get it checked", cls: "bg-danger/15 text-danger" },
};

interface Props {
  bikeSlug?: string;
  bikeName?: string;
  componentId?: string | null;
  starters: string[];
  onShowComponent?: (id: string) => void;
  /** Pre-fill and send a question (e.g. from a part panel). */
  pending?: { q: string; n: number } | null;
  compact?: boolean;
}

export function AssistantChat({ bikeSlug, bikeName, componentId, starters, onShowComponent, pending, compact }: Props) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [turns, busy]);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setQ("");
    const history = turns.flatMap((t): { role: "user" | "assistant"; content: string }[] =>
      t.role === "user" ? [{ role: "user" as const, content: t.text }] : t.role === "assistant" ? [{ role: "assistant" as const, content: `${t.answer.answer} ${t.answer.explanation}` }] : [],
    ).slice(-6);
    setTurns((ts) => [...ts, { role: "user", text }]);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: text, bikeSlug, componentId: componentId ?? undefined, history }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Something went wrong.");
      setTurns((ts) => [...ts, { role: "assistant", answer: json.data, notice: json.meta?.notice }]);
    } catch (e) {
      setTurns((ts) => [...ts, { role: "error", text: e instanceof Error ? e.message : "Something went wrong." }]);
    } finally {
      setBusy(false);
    }
  }

  // Send questions pushed in from elsewhere (e.g. "Ask about this part").
  const lastPending = useRef(0);
  useEffect(() => {
    if (pending && pending.n !== lastPending.current) {
      lastPending.current = pending.n;
      void ask(pending.q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  return (
    <div className={`flex min-h-0 flex-col ${compact ? "" : "h-full"}`}>
      <div className={`scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto ${compact ? "max-h-[52vh]" : ""}`}>
        {turns.length === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              Ask anything about {bikeName ? <span className="text-ink">{bikeName}</span> : "your bike"} — a part, a noise, a warning light, how to ride in rain.
              {componentId && getComponent(componentId) && <> Currently focused on <span className="text-accent">{getComponent(componentId)!.name}</span>.</>}
            </p>
            <div className="flex flex-wrap gap-2">
              {starters.map((s) => (
                <button key={s} type="button" className="chip text-left" onClick={() => ask(s)}>{s}</button>
              ))}
            </div>
          </div>
        )}
        {turns.map((t, i) =>
          t.role === "user" ? (
            <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent px-3.5 py-2 text-sm text-accent-ink">{t.text}</div>
          ) : t.role === "error" ? (
            <p key={i} className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{t.text}</p>
          ) : (
            <AnswerCard key={i} a={t.answer} notice={t.notice} onShowComponent={onShowComponent} onFollowUp={ask} />
          ),
        )}
        {busy && (
          <div className="flex items-center gap-2 text-sm text-muted">
            <span className="h-2 w-2 animate-pulse rounded-full bg-accent" /> Thinking about your bike…
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => { e.preventDefault(); void ask(q); }}
      >
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Why does my brake squeal?" maxLength={600} aria-label="Ask a question" />
        <button className="btn btn-primary shrink-0" disabled={busy || q.trim().length < 2}>Ask</button>
      </form>
      <p className="mt-2 text-[11px] leading-snug text-faint">Guidance, not a diagnosis. For brakes, steering, tyres or leaks, see a qualified mechanic.</p>
    </div>
  );
}

function AnswerCard({ a, notice, onShowComponent, onFollowUp }: {
  a: AssistantAnswer & { mode: "ai" | "offline"; sourceTitles: Record<string, string> };
  notice?: string;
  onShowComponent?: (id: string) => void;
  onFollowUp: (q: string) => void;
}) {
  const s = SAFETY[a.safetyLevel];
  return (
    <div className="space-y-3 rounded-2xl rounded-bl-md border border-line bg-surface-2 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`badge ${s.cls}`}>{s.label}</span>
        {a.requiresMechanic && <span className="badge bg-danger/10 text-danger">Mechanic recommended</span>}
        <span className="badge bg-surface-3 text-faint" title={notice}>{a.mode === "ai" ? "AI · grounded" : "Offline guide"}</span>
      </div>
      <p className="text-sm font-medium leading-relaxed text-ink">{a.answer}</p>
      <p className="text-sm leading-relaxed text-muted">{a.explanation}</p>
      {a.relatedComponents.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {a.relatedComponents.map((id) => (
            <button key={id} type="button" className="chip" onClick={() => onShowComponent?.(id)} disabled={!onShowComponent}>
              {onShowComponent && <span aria-hidden>◎</span>} {getComponent(id)?.name ?? id}
            </button>
          ))}
        </div>
      )}
      {a.followUpQuestions.length > 0 && (
        <div className="space-y-1">
          {a.followUpQuestions.map((f) => (
            <button key={f} type="button" onClick={() => onFollowUp(f)} className="block text-left text-xs text-accent hover:underline">→ {f}</button>
          ))}
        </div>
      )}
      {a.sources.length > 0 && (
        <p className="text-[11px] text-faint">Sources: {a.sources.map((id) => a.sourceTitles[id] ?? id).join(" · ")}</p>
      )}
    </div>
  );
}
