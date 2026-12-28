"use client";

import "leaflet/dist/leaflet.css";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { CITIES, searchWorkshops, type Workshop } from "./overpass";
import { MANUFACTURERS } from "@/domain/catalog";

type Status = { kind: "idle" | "locating" | "searching" | "done" | "error"; text?: string };

export function WorkshopFinder() {
  const params = useSearchParams();
  const brandSlug = params.get("brand");
  const brand = MANUFACTURERS.find((m) => m.slug === brandSlug);

  const mapEl = useRef<HTMLDivElement>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const [origin, setOrigin] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const [radius, setRadius] = useState(5000);
  const [results, setResults] = useState<Workshop[]>([]);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [active, setActive] = useState<string | null>(null);

  // Leaflet touches `window`, so load it only in the browser.
  useEffect(() => {
    let disposed = false;
    import("leaflet").then((mod) => {
      if (disposed || !mapEl.current || map.current) return;
      L.current = mod;
      map.current = mod.map(mapEl.current, { zoomControl: true, attributionControl: true }).setView([27.7049, 85.3143], 12);
      // Standard OSM tiles (fine for prototype traffic under the OSM tile usage policy; a production
      // deployment needs its own tile provider). Shown as-is on the light theme.
      mod.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map.current);
      layer.current = mod.layerGroup().addTo(map.current);
    });
    return () => { disposed = true; map.current?.remove(); map.current = null; };
  }, []);

  async function run(lat: number, lon: number, label: string, r = radius) {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setOrigin({ lat, lon, label });
    setStatus({ kind: "searching", text: `Searching within ${r / 1000} km of ${label}…` });
    try {
      const list = (await searchWorkshops(lat, lon, r, c.signal)).slice(0, 60);
      setResults(list);
      setStatus({ kind: "done", text: list.length ? `${list.length} places within ${r / 1000} km of ${label}` : `OpenStreetMap lists no motorcycle workshops within ${r / 1000} km. Try a bigger radius.` });
      draw(lat, lon, list);
    } catch (e) {
      if (c.signal.aborted) return;
      setStatus({ kind: "error", text: "The map search didn't respond. Try again in a minute." });
      console.warn(e);
    }
  }

  function draw(lat: number, lon: number, list: Workshop[]) {
    const mod = L.current, m = map.current, g = layer.current;
    if (!mod || !m || !g) return;
    g.clearLayers();
    mod.circleMarker([lat, lon], { radius: 7, color: "#1d4ed8", fillColor: "#1d4ed8", fillOpacity: 0.9, weight: 2 }).addTo(g).bindTooltip("Search centre");
    list.forEach((w) => {
      mod.circleMarker([w.lat, w.lon], { radius: 6, color: "#ffffff", fillColor: w.kind === "repair" ? "#c2410c" : "#16171b", fillOpacity: 0.9, weight: 2 })
        .addTo(g)
        .bindPopup(`<strong>${escapeHtml(w.name)}</strong><br/>${w.distanceKm.toFixed(1)} km · ${w.kind === "repair" ? "Repair workshop" : "Dealer / shop"}`)
        .on("click", () => setActive(w.id));
    });
    const pts: [number, number][] = [[lat, lon], ...list.slice(0, 20).map((w) => [w.lat, w.lon] as [number, number])];
    m.fitBounds(pts, { padding: [30, 30], maxZoom: 15 });
  }

  function locate() {
    if (!navigator.geolocation) { setStatus({ kind: "error", text: "This browser can't share location. Pick a city instead." }); return; }
    setStatus({ kind: "locating", text: "Waiting for your permission…" });
    navigator.geolocation.getCurrentPosition(
      (p) => run(p.coords.latitude, p.coords.longitude, "you"),
      (err) => setStatus({ kind: "error", text: err.code === 1 ? "Location permission was blocked. Pick a city instead." : "Couldn't get your location. Pick a city instead." }),
      { timeout: 15000, enableHighAccuracy: false, maximumAge: 120000 },
    );
  }

  const mentions = (w: Workshop) => !!brand && `${w.name} ${w.brand ?? ""}`.toLowerCase().includes(brand.name.toLowerCase().split(" ")[0]);
  const sorted = brand ? [...results].sort((a, b) => Number(mentions(b)) - Number(mentions(a)) || a.distanceKm - b.distanceKm) : results;
  const busy = status.kind === "searching" || status.kind === "locating";

  return (
    <div className="grid gap-4 lg:grid-cols-[400px_1fr]">
      <div className="card flex flex-col p-4 lg:h-[72vh]">
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary btn-sm" onClick={locate} disabled={busy}>◎ Use my location</button>
          <select className="rounded-full border border-line bg-surface-2 px-3 text-xs" value={radius} aria-label="Search radius"
            onChange={(e) => { const r = Number(e.target.value); setRadius(r); if (origin) run(origin.lat, origin.lon, origin.label, r); }}>
            {[2000, 5000, 10000, 20000].map((r) => <option key={r} value={r}>{r / 1000} km</option>)}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {CITIES.map((c) => <button key={c.name} className={`chip ${origin?.label === c.name ? "chip-on" : ""}`} disabled={busy} onClick={() => run(c.lat, c.lon, c.name)}>{c.name}</button>)}
        </div>
        <p className="mt-3 text-[11px] leading-snug text-faint">
          Location is optional. If you share it, only the coordinates are sent to the public OpenStreetMap Overpass service to search — pangre doesn&apos;t store them.
        </p>
        {brand && <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted">Showing places that mention <span className="text-ink">{brand.name}</span> first. OSM rarely records which brands a workshop services — call ahead.</p>}
        <p className={`mt-3 text-sm ${status.kind === "error" ? "text-danger" : "text-muted"}`} aria-live="polite">
          {busy && <span className="mr-2 inline-block h-3 w-3 animate-spin rounded-full border-2 border-accent border-t-transparent align-[-2px]" />}
          {status.text ?? "Pick a city or use your location."}
        </p>
        <ul className="scroll-thin mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
          {sorted.map((w) => (
            <li key={w.id}>
              <button
                className={`w-full rounded-xl border p-3 text-left transition ${active === w.id ? "border-accent/60 bg-accent/5" : "border-line bg-surface-2/50 hover:border-faint"}`}
                onClick={() => { setActive(w.id); map.current?.flyTo([w.lat, w.lon], 17, { duration: 0.6 }); }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{w.name}</p>
                  <span className="shrink-0 text-xs text-muted">{w.distanceKm.toFixed(1)} km</span>
                </div>
                <p className="mt-0.5 text-xs text-muted">
                  {w.kind === "repair" ? "Repair workshop" : "Dealer / shop"}{w.address ? ` · ${w.address}` : ""}
                  {mentions(w) && <span className="ml-2 text-accent">Mentions {brand!.name}</span>}
                </p>
                {w.hours && <p className="mt-1 text-xs text-faint">Hours: {w.hours}</p>}
                <div className="mt-2 flex flex-wrap gap-3 text-xs">
                  {w.phone && <a className="text-accent hover:underline" href={`tel:${w.phone.replace(/[^+\d]/g, "")}`} onClick={(e) => e.stopPropagation()}>Call {w.phone}</a>}
                  <a className="text-accent hover:underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${w.lat},${w.lon}`} onClick={(e) => e.stopPropagation()}>Directions ↗</a>
                </div>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-faint">Listings come from OpenStreetMap and are not ratings or endorsements.</p>
      </div>
      <div className="card relative h-[60vh] overflow-hidden lg:h-[72vh]">
        <div ref={mapEl} className="absolute inset-0" />
      </div>
    </div>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
