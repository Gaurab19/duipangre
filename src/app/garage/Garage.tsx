"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { BIKES, bikeTitle, getBike, getManufacturer, hasModel } from "@/domain/catalog";

/* ------------------------------------------------------------------ */
/* Storage: everything lives in this browser's localStorage only.       */
/* ------------------------------------------------------------------ */

interface ServiceEntry { id: string; date: string; km: number; kind: string; parts: string; costNpr?: number; notes?: string }
interface Reminder { id: string; label: string; everyKm?: number; everyMonths?: number; lastKm?: number; lastDate?: string }
interface GarageBike { id: string; slug: string; nickname?: string; purchased?: string; odometer: number; services: ServiceEntry[]; reminders: Reminder[] }
interface GarageState { version: 1; bikes: GarageBike[] }

const KEY = "duipangre.garage.v1";
const noopSubscribe = () => () => {};
const EMPTY: GarageState = { version: 1, bikes: [] };
const uid = () => (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2));

function parse(raw: string | null): GarageState {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as GarageState;
    if (v?.version !== 1 || !Array.isArray(v.bikes)) return EMPTY;
    return { version: 1, bikes: v.bikes.filter((b) => getBike(b.slug)) };
  } catch {
    return EMPTY;
  }
}

// useSyncExternalStore keeps SSR (empty) and the client (stored) consistent without hydration mismatches.
const listeners = new Set<() => void>();
let cacheRaw: string | null | undefined;
let cacheVal: GarageState = EMPTY;
function read(): GarageState {
  const raw = localStorage.getItem(KEY);
  if (raw !== cacheRaw) { cacheRaw = raw; cacheVal = parse(raw); }
  return cacheVal;
}
function write(next: GarageState) {
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === KEY && l();
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
}

function useGarage() {
  const state = useSyncExternalStore(subscribe, read, () => EMPTY);
  const update = (fn: (s: GarageState) => GarageState) => write(fn(read()));
  return [state, update] as const;
}

/* ------------------------------------------------------------------ */

function monthsBetween(a: string, b: Date) {
  const d = new Date(a);
  return (b.getFullYear() - d.getFullYear()) * 12 + (b.getMonth() - d.getMonth()) + (b.getDate() - d.getDate()) / 30;
}

type DueState = { level: "ok" | "soon" | "due"; text: string };
function reminderStatus(r: Reminder, odo: number, now: Date): DueState {
  const parts: string[] = [];
  let level: DueState["level"] = "ok";
  if (r.everyKm && r.lastKm != null) {
    const left = r.lastKm + r.everyKm - odo;
    parts.push(left <= 0 ? `${Math.abs(left).toLocaleString()} km overdue` : `${left.toLocaleString()} km left`);
    if (left <= 0) level = "due"; else if (left <= r.everyKm * 0.1) level = "soon";
  }
  if (r.everyMonths && r.lastDate) {
    const left = r.everyMonths - monthsBetween(r.lastDate, now);
    parts.push(left <= 0 ? `${Math.ceil(Math.abs(left))} mo overdue` : `${Math.max(0, Math.floor(left))} mo left`);
    if (left <= 0) level = "due"; else if (left <= 1 && level === "ok") level = "soon";
  }
  return { level, text: parts.join(" · ") || "Set when it was last done" };
}

export function Garage() {
  const search = useSearchParams();
  const addParam = search.get("add");
  const initialAdd = addParam && getBike(addParam) ? addParam : undefined;
  const [state, update] = useGarage();
  const [activeId, setActiveId] = useState<string | null>(null);
  // false during SSR/hydration, true on the client — avoids rendering stored data into server HTML.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const active = state.bikes.find((b) => b.id === activeId) ?? state.bikes[0];

  const patchBike = (id: string, fn: (b: GarageBike) => GarageBike) =>
    update((s) => ({ ...s, bikes: s.bikes.map((b) => (b.id === id ? fn(b) : b)) }));

  if (!mounted) return <div className="card h-80 animate-pulse" />;

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <aside className="space-y-3">
        {state.bikes.map((g) => {
          const bike = getBike(g.slug)!;
          const due = g.reminders.filter((r) => reminderStatus(r, g.odometer, new Date()).level !== "ok").length;
          return (
            <button key={g.id} onClick={() => setActiveId(g.id)}
              className={`card w-full p-4 text-left transition ${active?.id === g.id ? "border-accent/60" : "hover:border-faint"}`}>
              <p className="font-medium">{g.nickname || bikeTitle(bike)}</p>
              <p className="text-xs text-muted">{g.nickname ? `${bikeTitle(bike)} · ` : ""}{g.odometer.toLocaleString()} km</p>
              {due > 0 && <span className="badge mt-2 border-warn/40 text-warn">{due} reminder{due > 1 ? "s" : ""} need attention</span>}
            </button>
          );
        })}
        <AddBike key={initialAdd ?? "default"} defaultSlug={initialAdd} onAdd={(slug, nickname, odometer, purchased) => {
          const id = uid();
          update((s) => ({ ...s, bikes: [...s.bikes, { id, slug, nickname, odometer, purchased, services: [], reminders: [] }] }));
          setActiveId(id);
        }} />
        <DataControls state={state} onImport={(s) => update(() => s)} />
      </aside>

      {active ? (
        <BikeDiary key={active.id} g={active} onPatch={(fn) => patchBike(active.id, fn)}
          onRemove={() => { if (confirm("Remove this bike and its whole service history from this browser?")) update((s) => ({ ...s, bikes: s.bikes.filter((b) => b.id !== active.id) })); }} />
      ) : (
        <div className="card grid place-items-center p-10 text-center">
          <div>
            <p className="text-lg font-medium">Your garage is empty</p>
            <p className="mt-1 max-w-md text-sm text-muted">Add your bike to keep a service diary and reminders. Everything stays in this browser — no account needed.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function AddBike({ defaultSlug, onAdd }: { defaultSlug?: string; onAdd: (slug: string, nickname: string | undefined, odo: number, purchased?: string) => void }) {
  const [open, setOpen] = useState(Boolean(defaultSlug));
  const sortedBikes = useMemo(() => [...BIKES].sort((a, b) => bikeTitle(a).localeCompare(bikeTitle(b))), []);
  const [slug, setSlug] = useState(defaultSlug ?? sortedBikes[0].slug);
  const [nick, setNick] = useState("");
  const [odo, setOdo] = useState("");
  const [purchased, setPurchased] = useState("");
  if (!open) return <button className="btn w-full" onClick={() => setOpen(true)}>+ Add a bike</button>;
  return (
    <form className="card space-y-3 p-4" onSubmit={(e) => {
      e.preventDefault();
      onAdd(slug, nick.trim().slice(0, 40) || undefined, clampKm(odo), purchased || undefined);
      setOpen(false); setNick(""); setOdo(""); setPurchased("");
    }}>
      <Field label="Model">
        <select className="input" value={slug} onChange={(e) => setSlug(e.target.value)}>
          {sortedBikes.map((b) => <option key={b.slug} value={b.slug}>{bikeTitle(b)}</option>)}
        </select>
      </Field>
      <Field label="Nickname (optional)"><input className="input" value={nick} maxLength={40} onChange={(e) => setNick(e.target.value)} placeholder="e.g. Kaale" /></Field>
      <Field label="Odometer (km)"><input className="input" inputMode="numeric" value={odo} onChange={(e) => setOdo(e.target.value)} placeholder="12500" /></Field>
      <Field label="Bought on (optional)"><input className="input" type="date" value={purchased} onChange={(e) => setPurchased(e.target.value)} /></Field>
      <div className="flex gap-2"><button className="btn btn-primary btn-sm" type="submit">Add</button><button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}

const SERVICE_KINDS = ["General service", "Engine oil change", "Chain clean & lube", "Chain set replaced", "Brake pads", "Tyre", "Battery", "Air filter", "Spark plug", "Clutch", "Fork oil / seals", "Repair", "Other"];

function BikeDiary({ g, onPatch, onRemove }: { g: GarageBike; onPatch: (fn: (b: GarageBike) => GarageBike) => void; onRemove: () => void }) {
  const bike = getBike(g.slug)!;
  const now = useMemo(() => new Date(), []);
  const [odoDraft, setOdoDraft] = useState(String(g.odometer));
  const totalCost = g.services.reduce((s, e) => s + (e.costNpr ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-end justify-between gap-4 p-5">
        <div>
          <p className="eyebrow">{getManufacturer(bike.brand)?.name ?? bike.brand}</p>
          <h2 className="mt-1 text-2xl font-semibold">{g.nickname || bikeTitle(bike)}</h2>
          <p className="text-sm text-muted">{bikeTitle(bike)}{g.purchased ? ` · since ${new Date(g.purchased).toLocaleDateString()}` : ""}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/bikes/${bike.slug}`} className="btn btn-sm">{hasModel(bike) ? "Explore in 3D" : "Open bike record"}</Link>
            <Link href={`/workshops?brand=${encodeURIComponent(bike.brand)}`} className="btn btn-sm">Find a workshop</Link>
            <button className="btn btn-sm text-danger" onClick={onRemove}>Remove</button>
          </div>
        </div>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); const km = clampKm(odoDraft); onPatch((b) => ({ ...b, odometer: km })); setOdoDraft(String(km)); }}>
          <Field label="Odometer (km)"><input className="input w-32" inputMode="numeric" value={odoDraft} onChange={(e) => setOdoDraft(e.target.value)} /></Field>
          <button className="btn btn-sm" type="submit">Update</button>
        </form>
      </div>

      <section className="card p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Reminders</h3>
          <p className="text-xs text-faint">Use the intervals in your owner&apos;s manual — pangre doesn&apos;t guess them.</p>
        </div>
        <ul className="mt-3 space-y-2">
          {g.reminders.map((r) => {
            const st = reminderStatus(r, g.odometer, now);
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-2/50 px-3 py-2">
                <div>
                  <p className="text-sm font-medium">{r.label}</p>
                  <p className="text-xs text-muted">Every {[r.everyKm && `${r.everyKm.toLocaleString()} km`, r.everyMonths && `${r.everyMonths} months`].filter(Boolean).join(" or ")}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`badge ${st.level === "due" ? "border-danger/50 text-danger" : st.level === "soon" ? "border-warn/50 text-warn" : "text-ok"}`}>{st.text}</span>
                  <button className="btn btn-sm" title="Mark done today at current odometer"
                    onClick={() => onPatch((b) => ({ ...b, reminders: b.reminders.map((x) => x.id === r.id ? { ...x, lastKm: b.odometer, lastDate: today() } : x) }))}>Done today</button>
                  <button className="btn-icon" aria-label={`Delete reminder ${r.label}`} onClick={() => onPatch((b) => ({ ...b, reminders: b.reminders.filter((x) => x.id !== r.id) }))}>✕</button>
                </div>
              </li>
            );
          })}
          {!g.reminders.length && <li className="text-sm text-muted">No reminders yet.</li>}
        </ul>
        <AddReminder odometer={g.odometer} onAdd={(r) => onPatch((b) => ({ ...b, reminders: [...b.reminders, r] }))} />
      </section>

      <section className="card p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Service log</h3>
          {totalCost > 0 && <p className="text-sm text-muted">Total spent: <span className="text-ink">रु {totalCost.toLocaleString("en-IN")}</span></p>}
        </div>
        <AddService odometer={g.odometer} onAdd={(e) => onPatch((b) => ({ ...b, odometer: Math.max(b.odometer, e.km), services: [e, ...b.services].sort((x, y) => y.date.localeCompare(x.date) || y.km - x.km) }))} />
        <ol className="mt-4 space-y-2">
          {g.services.map((s) => (
            <li key={s.id} className="rounded-xl border border-line bg-surface-2/50 p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">{s.kind}</p>
                <p className="text-xs text-muted">{new Date(s.date).toLocaleDateString()} · {s.km.toLocaleString()} km{s.costNpr ? ` · रु ${s.costNpr.toLocaleString("en-IN")}` : ""}</p>
              </div>
              {s.parts && <p className="mt-1 text-sm text-muted">Parts: {s.parts}</p>}
              {s.notes && <p className="mt-1 text-sm text-muted">{s.notes}</p>}
              <button className="mt-2 text-xs text-faint hover:text-danger" onClick={() => onPatch((b) => ({ ...b, services: b.services.filter((x) => x.id !== s.id) }))}>Delete entry</button>
            </li>
          ))}
          {!g.services.length && <li className="text-sm text-muted">Nothing logged yet. Your next oil change is a good first entry.</li>}
        </ol>
      </section>
    </div>
  );
}

function AddReminder({ odometer, onAdd }: { odometer: number; onAdd: (r: Reminder) => void }) {
  const [label, setLabel] = useState("");
  const [km, setKm] = useState("");
  const [months, setMonths] = useState("");
  const [err, setErr] = useState("");
  return (
    <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_120px_120px_auto] sm:items-end" onSubmit={(e) => {
      e.preventDefault();
      const everyKm = km ? clampKm(km) : undefined;
      const everyMonths = months ? Math.min(Math.max(Math.round(Number(months)) || 0, 0), 120) : undefined;
      if (!label.trim()) return setErr("Give the reminder a name.");
      if (!everyKm && !everyMonths) return setErr("Enter a km or month interval from your manual.");
      onAdd({ id: uid(), label: label.trim().slice(0, 60), everyKm: everyKm || undefined, everyMonths: everyMonths || undefined, lastKm: odometer, lastDate: today() });
      setLabel(""); setKm(""); setMonths(""); setErr("");
    }}>
      <Field label="What"><input className="input" list="reminder-kinds" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Engine oil change" /></Field>
      <datalist id="reminder-kinds">{SERVICE_KINDS.map((k) => <option key={k} value={k} />)}</datalist>
      <Field label="Every km"><input className="input" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} placeholder="from manual" /></Field>
      <Field label="Every months"><input className="input" inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} placeholder="from manual" /></Field>
      <button className="btn btn-sm" type="submit">Add reminder</button>
      {err && <p className="text-xs text-danger sm:col-span-4">{err}</p>}
      <p className="text-[11px] text-faint sm:col-span-4">The countdown starts from today and your current odometer. Tap “Done today” after each service.</p>
    </form>
  );
}

function AddService({ odometer, onAdd }: { odometer: number; onAdd: (e: ServiceEntry) => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ date: today(), km: String(odometer), kind: SERVICE_KINDS[0], parts: "", cost: "", notes: "" });
  if (!open) return <button className="btn btn-sm mt-3" onClick={() => { setF((x) => ({ ...x, km: String(odometer) })); setOpen(true); }}>+ Log a service</button>;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="mt-3 grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      const cost = Number(f.cost.replace(/[^\d.]/g, ""));
      onAdd({ id: uid(), date: f.date || today(), km: clampKm(f.km), kind: f.kind, parts: f.parts.trim().slice(0, 200), costNpr: cost > 0 ? Math.round(Math.min(cost, 10_000_000)) : undefined, notes: f.notes.trim().slice(0, 500) || undefined });
      setOpen(false); setF({ date: today(), km: "", kind: SERVICE_KINDS[0], parts: "", cost: "", notes: "" });
    }}>
      <Field label="Date"><input className="input" type="date" value={f.date} max={today()} onChange={set("date")} /></Field>
      <Field label="Odometer (km)"><input className="input" inputMode="numeric" value={f.km} onChange={set("km")} /></Field>
      <Field label="Type"><select className="input" value={f.kind} onChange={set("kind")}>{SERVICE_KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field>
      <Field label="Cost (NPR, optional)"><input className="input" inputMode="numeric" value={f.cost} onChange={set("cost")} placeholder="1500" /></Field>
      <Field label="Parts replaced" className="sm:col-span-2"><input className="input" value={f.parts} maxLength={200} onChange={set("parts")} placeholder="Oil 1L, oil filter" /></Field>
      <Field label="Notes" className="sm:col-span-2"><textarea className="input min-h-16" value={f.notes} maxLength={500} onChange={set("notes")} placeholder="Workshop, what the mechanic said…" /></Field>
      <div className="flex gap-2 sm:col-span-2"><button className="btn btn-primary btn-sm" type="submit">Save entry</button><button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}

function DataControls({ state, onImport }: { state: GarageState; onImport: (s: GarageState) => void }) {
  return (
    <div className="flex gap-2 text-xs">
      <button className="text-muted hover:text-ink" disabled={!state.bikes.length} onClick={() => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
        const a = Object.assign(document.createElement("a"), { href: url, download: "pangre-garage.json" });
        a.click(); URL.revokeObjectURL(url);
      }}>Export backup</button>
      <span className="text-faint">·</span>
      <label className="cursor-pointer text-muted hover:text-ink">
        Import
        <input type="file" accept="application/json" className="hidden" onChange={async (e) => {
          const file = e.target.files?.[0]; e.target.value = "";
          if (!file || file.size > 2_000_000) return;
          const parsed = parse(await file.text());
        if (!parsed.bikes.length) { alert("That file doesn't look like a pangre garage backup."); return; }
          if (confirm(`Replace your garage with ${parsed.bikes.length} bike(s) from the backup?`)) onImport(parsed);
        }} />
      </label>
    </div>
  );
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="mb-1 block text-xs text-muted">{label}</span>{children}</label>;
}

const today = () => new Date().toISOString().slice(0, 10);
const clampKm = (v: string) => Math.min(Math.max(Math.round(Number(String(v).replace(/[^\d.]/g, ""))) || 0, 0), 2_000_000);
