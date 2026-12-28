/**
 * Domain types for the Duipangre prototype.
 *
 * These mirror the entities planned for the PostgreSQL schema
 * (manufacturers -> models -> generations/variants -> specifications,
 * components, mesh mappings). Today they are backed by typed in-repo
 * data; later the same shapes will come from the /api/v1 layer.
 */

export type VehicleType = "motorcycle" | "scooter";

/** How the engine sheds heat. Decides which cooling parts exist on the bike. */
export type EngineCooling = "air" | "oil" | "liquid";

/** How much we trust a fact. Nothing is shown as "verified" until a human checks a source. */
export type VerificationStatus = "verified" | "unverified" | "illustrative";

export interface Manufacturer {
  slug: string;
  name: string;
  country: string;
  /** Short, neutral description written by us. */
  blurb: string;
  /** Brand accent used only for UI tinting (not a logo). */
  accent: string;
}

export interface SpecRow {
  label: string;
  value: string;
}

export type ComponentCategory =
  | "engine"
  | "transmission"
  | "clutch"
  | "fuel"
  | "intake"
  | "exhaust"
  | "cooling"
  | "electrical"
  | "suspension"
  | "brakes"
  | "wheels"
  | "chassis"
  | "body"
  | "steering"
  | "controls";

export interface ComponentInfo {
  id: string;
  category: ComponentCategory;
  name: string;
  /**
   * Cooling systems this part belongs to. Absent means it is on every bike of
   * its drivetrain, so an air-cooled commuter is never offered a radiator.
   */
  cooling?: EngineCooling[];
  /** Workshop / everyday names, including romanised Nepali where common. */
  aka: string[];
  what: string;
  how: string;
  failure: string;
  symptoms: string[];
  care: string;
  /** Rough urgency if this part is suspected to be faulty. */
  safety: "critical" | "important" | "routine";
  /** Only meaningful for one drivetrain type. */
  only?: VehicleType;
}

/* ---------- 3D assets & mesh mapping ---------- */

export type AssetKind = "obj" | "glb";

export interface AssetLicence {
  source: string;
  licence: string;
  /** Whether we know we may show it publicly / commercially. */
  clearedForPublic: boolean;
}

export interface Vehicle3DAsset {
  id: string;
  kind: AssetKind;
  label: string;
  /** Served path under /public. */
  url: string;
  /** OBJ only: body colour applied to the grey areas of the texture atlas. */
  tint?: string;
  licence: AssetLicence;
  /** Honest statement about mechanical accuracy. */
  accuracy: string;
}

/* ---------- Catalogue ---------- */

export interface Bike {
  slug: string;
  brand: string;
  model: string;
  /** Generation / variant label, kept distinct per the catalogue rules. */
  generation?: string;
  type: VehicleType;
  segment: string;
  tagline: string;
  /** Approximate displacement for sorting / filters. */
  cc: number;
  /** Air, air-oil or liquid. Used to hide cooling parts the bike doesn't have. */
  cooling: EngineCooling;
  /**
   * Four headline figures, the same labels and order on every bike:
   * Power, Torque, Kerb weight, Tank. A missing figure renders as an em dash.
   */
  quick: SpecRow[];
  specs: SpecRow[];
  specStatus: VerificationStatus;
  specSource: string;
  /**
   * Real 3D models of this bike. Empty means the mesh is still pending:
   * the bike's record page works, but there is no stage to put it on.
   */
  assets: Vehicle3DAsset[];
  /** Still image rendered from the 3D model, for cards. Absent when there is no mesh. */
  poster?: string;
  /** Official distributor in Nepal, where applicable. */
  distributor?: string;
  /** Short note on the Nepal-market version (e.g. assembly, ABS/BS6 spec, variant). */
  nepalNotes?: string;
}

/** What the catalogue sends to the browser instead of the full record. */
export interface BikeSummary {
  slug: string;
  brand: string;
  model: string;
  generation?: string;
  type: VehicleType;
  segment: string;
  tagline: string;
  cc: number;
  cooling: EngineCooling;
  quick: SpecRow[];
  hasModel: boolean;
  poster?: string;
  distributor?: string;
}

/* ---------- Catalogue browsing ---------- */

export type CcBand = "all" | "u125" | "m200" | "m400" | "open";
export type ModelFilter = "all" | "3d" | "pending";
export type BikeSort = "name" | "cc-asc" | "cc-desc";

/** Tabs on the record page of a bike that has no mesh yet. */
export type RecordTab = "overview" | "parts" | "symptoms" | "ask";
