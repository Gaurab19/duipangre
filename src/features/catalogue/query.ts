import type { BikeSort, BikeSummary, CcBand, ModelFilter, VehicleType } from "@/domain/types";
import { getManufacturer } from "@/domain/catalog";

/**
 * Catalogue browsing state. Pure functions only, so the filter rules can be
 * unit-tested without React and reused by any client surface.
 */

export interface CatalogueQuery {
  /** Free text over brand, model and segment. */
  q: string;
  type: VehicleType | "all";
  /** Manufacturer slug, or "all". */
  brand: string | "all";
  cc: CcBand;
  /** Whether a 3D mesh exists. */
  model: ModelFilter;
  sort: BikeSort;
}

export const DEFAULT_QUERY: CatalogueQuery = {
  q: "",
  type: "all",
  brand: "all",
  cc: "all",
  model: "all",
  sort: "name",
};

export const CC_BANDS: { id: CcBand; label: string }[] = [
  { id: "all", label: "All sizes" },
  { id: "u125", label: "Up to 125 cc" },
  { id: "m200", label: "126–200 cc" },
  { id: "m400", label: "201–400 cc" },
  { id: "open", label: "Above 400 cc" },
];

export const MODEL_FILTERS: { id: ModelFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "3d", label: "3D model ready" },
  { id: "pending", label: "Model pending" },
];

export const SORTS: { id: BikeSort; label: string }[] = [
  { id: "name", label: "Name, A–Z" },
  { id: "cc-asc", label: "Engine size, small first" },
  { id: "cc-desc", label: "Engine size, large first" },
];

const TYPES: (VehicleType | "all")[] = ["all", "motorcycle", "scooter"];
const BANDS = CC_BANDS.map((b) => b.id);
const MODELS = MODEL_FILTERS.map((m) => m.id);
const SORT_IDS = SORTS.map((s) => s.id);

const pick = <T extends string>(value: string | null | undefined, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/** Reads catalogue state out of the URL. Unknown values fall back to defaults. */
export function parseQuery(search: Pick<URLSearchParams, "get">): CatalogueQuery {
  const brand = search.get("brand")?.trim() || "all";
  return {
    q: (search.get("q") ?? "").slice(0, 80),
    type: pick(search.get("type"), TYPES, "all"),
    brand: brand === "all" || getManufacturer(brand) ? brand : "all",
    cc: pick(search.get("cc"), BANDS, "all"),
    model: pick(search.get("model"), MODELS, "all"),
    sort: pick(search.get("sort"), SORT_IDS, "name"),
  };
}

/** Serialises catalogue state, omitting defaults so the URL stays readable. */
export function toQueryString(q: CatalogueQuery): string {
  const params = new URLSearchParams();
  if (q.q.trim()) params.set("q", q.q.trim());
  if (q.type !== "all") params.set("type", q.type);
  if (q.brand !== "all") params.set("brand", q.brand);
  if (q.cc !== "all") params.set("cc", q.cc);
  if (q.model !== "all") params.set("model", q.model);
  if (q.sort !== "name") params.set("sort", q.sort);
  return params.toString();
}

export function bandOf(cc: number): CcBand {
  if (cc <= 125) return "u125";
  if (cc <= 200) return "m200";
  if (cc <= 400) return "m400";
  return "open";
}

export function matchesQuery(bike: BikeSummary, q: CatalogueQuery): boolean {
  if (q.type !== "all" && bike.type !== q.type) return false;
  if (q.brand !== "all" && bike.brand !== q.brand) return false;
  if (q.cc !== "all" && (bike.cc <= 0 || bandOf(bike.cc) !== q.cc)) return false;
  if (q.model === "3d" && !bike.hasModel) return false;
  if (q.model === "pending" && bike.hasModel) return false;
  const text = q.q.trim().toLowerCase();
  if (!text) return true;
  const brandName = getManufacturer(bike.brand)?.name ?? bike.brand;
  return `${brandName} ${bike.model} ${bike.generation ?? ""} ${bike.segment} ${bike.distributor ?? ""}`.toLowerCase().includes(text);
}

const SORTED: Record<BikeSort, (a: BikeSummary, b: BikeSummary) => number> = {
  name: (a, b) => modelName(a).localeCompare(modelName(b)),
  "cc-asc": (a, b) => a.cc - b.cc || modelName(a).localeCompare(modelName(b)),
  "cc-desc": (a, b) => b.cc - a.cc || modelName(a).localeCompare(modelName(b)),
};

function modelName(b: BikeSummary) {
  const brand = getManufacturer(b.brand)?.name ?? b.brand;
  return `${brand} ${b.model}`;
}

export function filterBikes(bikes: BikeSummary[], q: CatalogueQuery): BikeSummary[] {
  return bikes.filter((b) => matchesQuery(b, q)).sort(SORTED[q.sort]);
}

/** Human labels for the filters that differ from default, used by the empty state. */
export function filterSummary(q: CatalogueQuery): string[] {
  const out: string[] = [];
  if (q.q.trim()) out.push(`“${q.q.trim()}”`);
  if (q.type !== "all") out.push(q.type === "scooter" ? "Scooter" : "Motorcycle");
  if (q.brand !== "all") out.push(getManufacturer(q.brand)?.name ?? q.brand);
  if (q.cc !== "all") out.push(CC_BANDS.find((b) => b.id === q.cc)?.label ?? q.cc);
  if (q.model === "3d") out.push("3D model ready");
  if (q.model === "pending") out.push("Model pending");
  return out;
}

export function isDefaultQuery(q: CatalogueQuery) {
  return toQueryString(q) === "";
}
