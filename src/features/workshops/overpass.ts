/** OpenStreetMap workshop search via the public Overpass API. */

export interface Workshop {
  id: string;
  name: string;
  kind: "repair" | "dealer";
  lat: number;
  lon: number;
  distanceKm: number;
  phone?: string;
  hours?: string;
  brand?: string;
  address?: string;
}

// Public community instances; each is best-effort and may be busy (502/429) or briefly broken.
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((res, rej) => {
    const t = setTimeout(res, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); rej(signal.reason); }, { once: true });
  });

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180;
  const h = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

type OsmElement = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

export async function searchWorkshops(lat: number, lon: number, radiusM: number, signal?: AbortSignal): Promise<Workshop[]> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error("Invalid coordinates");
  const r = Math.round(Math.min(Math.max(radiusM, 500), 25_000));
  const at = `(around:${r},${lat.toFixed(5)},${lon.toFixed(5)})`;
  const query = `[out:json][timeout:20];(nwr["shop"="motorcycle_repair"]${at};nwr["craft"="motorcycle_repair"]${at};nwr["shop"="motorcycle"]${at};nwr["service:vehicle:motorcycle"="yes"]${at};);out center 120;`;
  let lastErr: unknown;
  // Two passes over the mirrors; the second waits first, as the servers ask busy clients to back off.
  for (const [pass, url] of [...ENDPOINTS.map((u) => [0, u] as const), ...ENDPOINTS.map((u) => [1, u] as const)]) {
    try {
      if (pass === 1 && url === ENDPOINTS[0]) await sleep(2500, signal);
      const res = await fetch(url, { method: "POST", body: new URLSearchParams({ data: query }), signal: signal ?? AbortSignal.timeout(25_000) });
      if (!res.ok) throw new Error(`Overpass ${res.status}`);
      const json = (await res.json()) as { elements?: OsmElement[] };
      if (!Array.isArray(json.elements)) throw new Error("Unexpected Overpass response");
      const seen = new Set<string>();
      return json.elements
        .map((e): Workshop | null => {
          const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
          if (la == null || lo == null) return null;
          const t = e.tags ?? {};
          const name = t.name || t["name:en"] || t["name:ne"] || "Unnamed workshop";
          return {
            id: `${e.type}/${e.id}`,
            name,
            kind: t.shop === "motorcycle" ? "dealer" : "repair",
            lat: la,
            lon: lo,
            distanceKm: haversineKm(lat, lon, la, lo),
            phone: t.phone || t["contact:phone"],
            hours: t.opening_hours,
            brand: t.brand,
            address: [t["addr:street"], t["addr:city"]].filter(Boolean).join(", ") || undefined,
          };
        })
        .filter((w): w is Workshop => !!w && !seen.has(w.id) && !!seen.add(w.id))
        .sort((a, b) => a.distanceKm - b.distanceKm);
    } catch (e) {
      if (signal?.aborted) throw e;
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Map search unavailable");
}

export const CITIES: { name: string; lat: number; lon: number }[] = [
  { name: "Kathmandu", lat: 27.7049, lon: 85.3143 },
  { name: "Lalitpur", lat: 27.6644, lon: 85.3188 },
  { name: "Bhaktapur", lat: 27.671, lon: 85.4298 },
  { name: "Pokhara", lat: 28.2096, lon: 83.9856 },
  { name: "Bharatpur", lat: 27.6833, lon: 84.4333 },
  { name: "Butwal", lat: 27.7006, lon: 83.4483 },
  { name: "Biratnagar", lat: 26.4525, lon: 87.2718 },
  { name: "Dharan", lat: 26.8125, lon: 87.2836 },
  { name: "Nepalgunj", lat: 28.05, lon: 81.6167 },
];
