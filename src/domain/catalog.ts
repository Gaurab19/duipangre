import type { Bike, BikeSummary, Manufacturer, SpecRow } from "./types";

/**
 * Vehicle catalogue for Duipangre (Nepal market).
 *
 * Bikes with a verified, detailed 3D mesh open directly in the interactive 3D
 * studio (`hasModel(b) === true`). Bikes whose mesh is still pending open a
 * complete record page (`VehicleRecord`) with Nepal-market specifications,
 * drivetrain-filtered parts, symptoms, AI mechanic, and local `.glb` preview.
 * Nothing is drawn as a stand-in toy mesh.
 *
 * Specs are taken from published Nepal distributor / BS6 listings and stay
 * `unverified` until checked against a physical Nepal owner's manual. Variants
 * change by batch and emission update, so never use these for service work.
 * Prices are intentionally omitted (they change often with customs/tax updates).
 */

export const MANUFACTURERS: Manufacturer[] = [
  { slug: "bajaj", name: "Bajaj", country: "India", accent: "#0284c7", blurb: "Pulsar streetfighters and everyday commuters distributed in Nepal by HH Bajaj." },
  { slug: "royal-enfield", name: "Royal Enfield", country: "India", accent: "#9a3412", blurb: "Long-stroke classics and Himalayan tourers assembled in Birgunj by Alpha Automotive." },
  { slug: "yamaha", name: "Yamaha", country: "Japan", accent: "#1d4ed8", blurb: "Blue Core commuters, VVA sports bikes and hybrid scooters from MAW Rides." },
  { slug: "honda", name: "Honda", country: "Japan", accent: "#dc2626", blurb: "PGM-FI scooters, reliable commuters and trail bikes from Syakar Trading." },
  { slug: "tvs", name: "TVS", country: "India", accent: "#0f766e", blurb: "Apache street machines, Raider commuters and NTORQ scooters from Jagdamba Motors." },
  { slug: "hero", name: "Hero", country: "India", accent: "#b91c1c", blurb: "Nepal's trail-favourite Xpulse 200 4V and everyday Splendor commuters." },
  { slug: "ktm", name: "KTM", country: "Austria", accent: "#e8590c", blurb: "Trellis-framed Duke streetfighters and Adventure tourers from HH Bajaj." },
  { slug: "triumph", name: "Triumph", country: "UK / India", accent: "#111827", blurb: "Modern-classic 400 cc roadsters and scramblers distributed in Nepal by HH Bajaj." },
  { slug: "suzuki", name: "Suzuki", country: "Japan", accent: "#0369a1", blurb: "Access and Burgman scooters plus Gixxer street bikes from VG Suzuki." },
  { slug: "vespa", name: "Vespa", country: "Italy", accent: "#2f8f6b", blurb: "Steel-monocoque retro scooters distributed in Nepal by Dugar Brothers." },
  { slug: "crossfire", name: "Crossfire", country: "Austria / Nepal", accent: "#b45309", blurb: "Air- and liquid-cooled dual-sport and enduro motorcycles built for Nepali trails." },
  { slug: "open-models", name: "Open models", country: "Shared", accent: "#3f3f46", blurb: "Freely licensed motorcycle and scooter shapes for exploring drivetrain parts in 3D." },
];

const SOURCE_NEPAL = "Headline figures from Nepal distributor / BS6 public listings; unverified against the printed owner's manual.";
const SOURCE_GLOBAL = "Headline figures from manufacturer public listings, not yet verified for the Nepal-market variant.";

/** Badge text for how much a bike's figures can be trusted. */
export const SPEC_STATUS_LABEL: Record<Bike["specStatus"], string> = {
  verified: "Verified",
  unverified: "Unverified",
  illustrative: "Generic model",
};

/** Displacement for display. Generic models have none, so they show an em dash. */
export function displacementLabel(cc: number) {
  return cc > 0 ? `${cc} cc` : "—";
}

/** Same, with the approximate marker used in prose ("~1301 cc"). */
export function approxDisplacement(cc: number) {
  return cc > 0 ? `~${cc} cc` : "Displacement not listed";
}

const spec = (...rows: [string, string][]): SpecRow[] => rows.map(([label, value]) => ({ label, value }));

/** The four headline figures, in a fixed order so they line up everywhere. */
const quick = (power: string, torque: string, weight: string, tank: string): SpecRow[] =>
  spec(["Power", power], ["Torque", torque], ["Kerb weight", weight], ["Tank", tank]);

/**
 * A bike built from a freely licensed model rather than a manufacturer mesh.
 * Everything that could be mistaken for a real spec is left as an em dash, and
 * the credit is carried on the asset itself.
 */
function openModel(input: {
  slug: string;
  model: string;
  type: Bike["type"];
  segment: string;
  cc: number;
  tagline: string;
  file: string;
  credit: string;
  described: string;
}): Bike {
  const credit = `${input.credit}, licensed CC BY 4.0.`;
  return {
    slug: input.slug,
    brand: "open-models",
    model: input.model,
    type: input.type,
    segment: input.segment,
    tagline: input.tagline,
    cc: input.cc,
    cooling: input.type === "scooter" ? "air" : input.slug === "open-street-motorcycle" ? "liquid" : "air",
    quick: spec(["Power", "—"], ["Torque", "—"], ["Kerb weight", "—"], ["Tank", "—"]),
    specs: spec(
      ["Model", "Generic — not a specific make or model"],
      ["Mesh", "Split into parts by pangre (engine, tank, seat, exhaust, brakes, lights…)"],
      ["Licence", "CC BY 4.0 — vinish.dev"],
    ),
    specStatus: "illustrative",
    specSource: "No manufacturer specification exists for this model. It is a generic shape from an open library.",
    poster: `/posters/open-${input.file}-studio.jpg`,
    assets: [{
      id: `${input.file}-glb`,
      kind: "glb",
      label: "Detailed model",
      url: `/models/open/${input.file}.glb`,
      licence: { source: `vinish.dev — free motorcycle models (https://vinish.dev/free-3d-models/motorcycles). ${credit}`, licence: "CC BY 4.0", clearedForPublic: true },
      accuracy: `${input.described} Model by vinish.dev under CC BY 4.0. It is a generic shape, not a specific make or model. pangre split its six source meshes into separate parts by material and position (scripts/segment-open-glb.mjs), so part boundaries are approximate.`,
    }],
  };
}

export const BIKES: Bike[] = [
  /* ---------- 3D models ready ---------- */

  {
    slug: "ktm-1290-super-duke-r", brand: "ktm", model: "1290 Super Duke R", type: "motorcycle", segment: "Hyper naked", cc: 1301, cooling: "liquid",
    tagline: "KTM's big-twin hyper naked (demo 3D stage; not an official Nepal showroom model).",
    quick: quick("180 PS", "140 Nm", "200 kg", "16 L"),
    specs: spec(["Engine", "1,301 cc V-twin, liquid-cooled"], ["Gearbox", "6-speed"], ["Frame", "Steel trellis"], ["Swingarm", "Single-sided"]),
    specStatus: "unverified", specSource: SOURCE_GLOBAL,
    nepalNotes: "Not officially sold through HH Bajaj showrooms in Nepal (Nepal's KTM lineup is 200–390 cc); included here because a detailed 3D mesh is available for exploring liquid-cooled trellis bikes.",
    poster: "/posters/ktm-1290-super-duke-r-studio.jpg",
    assets: [{
      id: "duke-glb", kind: "glb", label: "Detailed model", url: "/models/duke/duke.glb",
      licence: { source: "Third-party mesh supplied by the project owner (originally an STL)", licence: "Unknown — not cleared", clearedForPublic: false },
      accuracy: "A detailed third-party mesh. Its shape (V-twin, trellis frame, single-sided swingarm) matches the 1290 Super Duke R, but the exact model year is unverified. Paint and part regions were assigned by pangre's conversion script and are approximate.",
    }],
  },
  {
    slug: "vespa-vxl-125", brand: "vespa", model: "VXL 125", generation: "BS6 FI", type: "scooter", segment: "Retro scooter", cc: 124, cooling: "air",
    tagline: "Full-steel monocoque retro scooter with 3-valve FI engine and CBS.",
    quick: quick("9.5 PS", "10.1 Nm", "115 kg", "7.4 L"),
    specs: spec(
      ["Engine", "124.45 cc single, 3-valve, forced air-cooled FI"],
      ["Transmission", "CVT automatic"],
      ["Brakes", "200 mm front disc, 140 mm rear drum (CBS)"],
      ["Suspension", "Single-sided trailing link front, hydraulic rear"],
      ["Body", "Monocoque full-steel body"],
      ["Ground clearance", "155 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Dugar Brothers & Sons",
    nepalNotes: "Sold in Nepal as the BS6 / OBD-II FI variant with 200 mm front disc, CBS, and 11-inch front / 10-inch rear tubeless tyres.",
    poster: "/posters/vespa-vxl-125-studio.jpg",
    assets: [{
      id: "vespa-obj", kind: "obj", label: "Detailed model", url: "/models/vespa/Vespa.obj", tint: "#8fc9b3",
      licence: { source: "Third-party mesh supplied by the project owner", licence: "Unknown — not cleared", clearedForPublic: false },
      accuracy: "A textured third-party Vespa mesh. It is a generic modern Vespa body rather than specifically the VXL, and parts are grouped by object name, so regions are approximate.",
    }],
  },

  /* ---------- Nepal-market motorcycles & scooters (specs & parts ready; 3D mesh pending) ---------- */

  // Bajaj (HH Bajaj)
  {
    slug: "bajaj-pulsar-150-td", brand: "bajaj", model: "Pulsar 150", generation: "Twin Disc · BS6 FI", type: "motorcycle", segment: "Commuter sport", cc: 150, cooling: "air",
    tagline: "Nepal's long-running 150 cc daily workhorse, now with BS6 FI and split seats on the TD trim.",
    quick: quick("14 PS", "13.4 Nm", "150 kg", "15 L"),
    specs: spec(
      ["Engine", "149.5 cc single, 2-valve DTS-i FI, air-cooled"],
      ["Gearbox", "5-speed constant mesh"],
      ["Brakes", "Front & rear disc (TD) with single-channel ABS; SD uses rear drum"],
      ["Suspension", "Telescopic front forks, twin Nitrox gas shocks"],
      ["Ground clearance", "165 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "HH Bajaj (Hansraj Hulaschand & Co.)",
    nepalNotes: "Sold in Nepal in both Single Disc (SD, ~144 kg, rear drum) and Twin Disc (TD, ~150 kg, split seat, rear disc) BS6 FI variants.",
    assets: [],
  },
  {
    slug: "bajaj-pulsar-ns200", brand: "bajaj", model: "Pulsar NS200", generation: "BS6 FI · USD Fork", type: "motorcycle", segment: "Street naked", cc: 200, cooling: "liquid",
    tagline: "Liquid-cooled, perimeter-framed streetfighter updated in Nepal with USD forks and dual-channel ABS.",
    quick: quick("24.5 PS", "18.74 Nm", "158 kg", "12 L"),
    specs: spec(
      ["Engine", "199.5 cc single, 4-valve SOHC, liquid-cooled FI"],
      ["Gearbox", "6-speed"],
      ["Brakes", "300 mm front & 230 mm rear disc, dual-channel ABS"],
      ["Suspension", "33 mm USD front forks, Nitrox monoshock rear"],
      ["Frame", "Pressed-steel perimeter frame"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "HH Bajaj (Hansraj Hulaschand & Co.)",
    nepalNotes: "Nepal lineup transitioned from earlier single-channel ABS telescopic models to the BS6 FI USD fork, dual-channel ABS, Bluetooth digital-console edition.",
    assets: [],
  },
  {
    slug: "bajaj-pulsar-n160", brand: "bajaj", model: "Pulsar N160", generation: "Dual-Channel ABS", type: "motorcycle", segment: "Street naked", cc: 165, cooling: "oil",
    tagline: "Torque-focused oil-cooled 165 cc street bike with standard dual-channel ABS and LED projector.",
    quick: quick("16 PS", "14.65 Nm", "154 kg", "14 L"),
    specs: spec(
      ["Engine", "164.82 cc single, 2-valve oil-cooled FI"],
      ["Gearbox", "5-speed"],
      ["Brakes", "300 mm front & 230 mm rear disc, dual-channel ABS"],
      ["Suspension", "Telescopic (or 37 mm USD on newer batch) front, monoshock rear"],
      ["Ground clearance", "165 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "HH Bajaj (Hansraj Hulaschand & Co.)",
    nepalNotes: "One of the few 160 cc bikes in Nepal offered with dual-channel ABS as standard; newer batches also add USD forks and Bluetooth cluster.",
    assets: [],
  },
  {
    slug: "bajaj-pulsar-220f", brand: "bajaj", model: "Pulsar 220F", generation: "BS6 FI · ABS", type: "motorcycle", segment: "Semi-faired tourer", cc: 220, cooling: "oil",
    tagline: "Nepal's classic semi-faired highway tourer with an oil-cooled 220 cc FI engine.",
    quick: quick("20.9 PS", "18.55 Nm", "160 kg", "15 L"),
    specs: spec(
      ["Engine", "220 cc single, 2-valve DTS-i FI, oil-cooled"],
      ["Gearbox", "5-speed"],
      ["Brakes", "280 mm front & 230 mm rear disc, single-channel ABS"],
      ["Suspension", "Telescopic front forks, 5-step Nitrox twin shocks"],
      ["Lighting", "Projector low-beam headlamp in half-fairing"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "HH Bajaj (Hansraj Hulaschand & Co.)",
    nepalNotes: "Re-introduced in Nepal in BS6 FI form with single-channel ABS, Bluetooth digital-analogue console, and USB charging.",
    assets: [],
  },
  {
    slug: "bajaj-dominar-400", brand: "bajaj", model: "Dominar 400", generation: "BS6 · Touring", type: "motorcycle", segment: "Power cruiser", cc: 373, cooling: "liquid",
    tagline: "Liquid-cooled 373 cc highway tourer with USD forks, slipper clutch, and factory touring kit.",
    quick: quick("40 PS", "35 Nm", "192 kg", "13 L"),
    specs: spec(
      ["Engine", "373.3 cc single, DOHC 4-valve triple-spark FI, liquid-cooled"],
      ["Gearbox", "6-speed with assist & slipper clutch"],
      ["Brakes", "320 mm radial front & 230 mm rear disc, dual-channel ABS"],
      ["Suspension", "43 mm USD front forks, Nitrox monoshock rear"],
      ["Touring kit", "Tall visor, handguards, bash plate, luggage carrier (UG)"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "HH Bajaj (Hansraj Hulaschand & Co.)",
    nepalNotes: "Sold in Nepal in the Touring (UG) trim with factory handguards, engine bash plate, pillion backrest, and navigation stay.",
    assets: [],
  },

  // Royal Enfield (Alpha Automotive)
  {
    slug: "royal-enfield-classic-350", brand: "royal-enfield", model: "Classic 350", generation: "J-Series · BS6", type: "motorcycle", segment: "Retro cruiser", cc: 349, cooling: "oil",
    tagline: "Counterbalanced 349 cc J-series thumper assembled in Nepal for highway and hill cruising.",
    quick: quick("20.2 bhp", "27 Nm", "195 kg", "13 L"),
    specs: spec(
      ["Engine", "349 cc single, SOHC air-oil cooled FI (J-series)"],
      ["Gearbox", "5-speed"],
      ["Brakes", "300 mm front disc (single- or dual-channel ABS depending on trim)"],
      ["Suspension", "41 mm telescopic front, twin emulsion shocks rear"],
      ["Ground clearance", "170 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Alpha Automotive",
    nepalNotes: "Assembled locally at Royal Enfield's Birgunj CKD plant in Nepal; sold in single-channel (rear drum/disc) and dual-channel ABS Signals/Halcyon/Chrome trims.",
    assets: [],
  },
  {
    slug: "royal-enfield-hunter-350", brand: "royal-enfield", model: "Hunter 350", generation: "Metro · BS6", type: "motorcycle", segment: "Retro roadster", cc: 349, cooling: "oil",
    tagline: "Shorter-wheelbase, 17-inch-wheel sibling to the Classic 350 built for tight Kathmandu traffic.",
    quick: quick("20.2 bhp", "27 Nm", "181 kg", "13 L"),
    specs: spec(
      ["Engine", "349 cc single, SOHC air-oil cooled FI (J-series)"],
      ["Gearbox", "5-speed"],
      ["Brakes", "300 mm front & 270 mm rear disc, dual-channel ABS (Metro)"],
      ["Wheels", "17-inch cast alloys with tubeless tyres"],
      ["Seat height", "790 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Alpha Automotive",
    nepalNotes: "Sold in Nepal primarily in the Metro dual-channel ABS trim with 17-inch tubeless alloy wheels (Retro spoke trim is 177 kg with rear drum).",
    assets: [],
  },
  {
    slug: "royal-enfield-himalayan-450", brand: "royal-enfield", model: "Himalayan 450", generation: "Sherpa · BS6", type: "motorcycle", segment: "Adventure tourer", cc: 452, cooling: "liquid",
    tagline: "Liquid-cooled Sherpa 450 adventure tourer built for Mustang, Manang, and high mountain passes.",
    quick: quick("39.5 bhp", "40 Nm", "196 kg", "17 L"),
    specs: spec(
      ["Engine", "452 cc single, DOHC 4-valve, liquid-cooled FI"],
      ["Gearbox", "6-speed with assist & slipper clutch"],
      ["Brakes", "320 mm front & 270 mm rear disc, switchable rear ABS"],
      ["Suspension", "43 mm Showa USD front (200 mm travel), linkage monoshock rear"],
      ["Ground clearance", "230 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Alpha Automotive",
    nepalNotes: "Nepal variants include Kaza Brown, Slate, Kamet White (tubeless spoke option), and Hanle Black with circular TFT Tripper Dash and ride-by-wire modes.",
    assets: [],
  },

  // Yamaha (MAW Rides)
  {
    slug: "yamaha-fzs-fi-v3", brand: "yamaha", model: "FZ-S FI V3", generation: "Deluxe · BS6", type: "motorcycle", segment: "Commuter naked", cc: 149, cooling: "air",
    tagline: "Lightweight, easy-handling 149 cc street commuter — a staple on Nepali city and valley roads.",
    quick: quick("12.4 PS", "13.3 Nm", "135 kg", "13 L"),
    specs: spec(
      ["Engine", "149 cc single, SOHC 2-valve Blue Core FI, air-cooled"],
      ["Gearbox", "5-speed"],
      ["Brakes", "282 mm front & 220 mm rear disc, single-channel ABS"],
      ["Suspension", "41 mm telescopic front, 7-step adjustable Monocross rear"],
      ["Tyres", "100/80-17 front, 140/60-R17 radial rear"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "MAW Rides",
    nepalNotes: "Sold in Nepal in Standard and Deluxe (LED tail, coloured alloys, Y-Connect Bluetooth on X-Connect batches) BS6 trims.",
    assets: [],
  },
  {
    slug: "yamaha-r15-v4", brand: "yamaha", model: "YZF-R15 V4", generation: "VVA · BS6", type: "motorcycle", segment: "Supersport", cc: 155, cooling: "liquid",
    tagline: "Liquid-cooled VVA 155 cc sportbike with USD forks, slipper clutch, and traction control.",
    quick: quick("18.4 PS", "14.2 Nm", "142 kg", "11 L"),
    specs: spec(
      ["Engine", "155 cc single, SOHC 4-valve VVA, liquid-cooled FI"],
      ["Gearbox", "6-speed with assist & slipper clutch"],
      ["Brakes", "282 mm front & 220 mm rear disc, dual-channel ABS"],
      ["Suspension", "37 mm USD front forks, linked Monocross rear"],
      ["Electronics", "Traction control, Track/Street modes, quickshifter (Racing Blue/M)"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "MAW Rides",
    nepalNotes: "Offered in Nepal as R15 V4 Standard, Racing Blue, and R15M (which adds quickshifter and silver swingarm/fork caps).",
    assets: [],
  },
  {
    slug: "yamaha-mt-15-v2", brand: "yamaha", model: "MT-15 V2", generation: "VVA · BS6", type: "motorcycle", segment: "Streetfighter", cc: 155, cooling: "liquid",
    tagline: "Upright naked sibling to the R15 V4 with USD forks, Deltabox frame, and crisp mid-range punch.",
    quick: quick("18.4 PS", "14.1 Nm", "141 kg", "10 L"),
    specs: spec(
      ["Engine", "155 cc single, SOHC 4-valve VVA, liquid-cooled FI"],
      ["Gearbox", "6-speed with assist & slipper clutch"],
      ["Brakes", "282 mm front & 220 mm rear disc, dual-channel ABS"],
      ["Suspension", "37 mm USD front forks, Monocross rear"],
      ["Frame", "Deltabox frame with aluminium swingarm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "MAW Rides",
    nepalNotes: "V2 in Nepal upgrades over V1 with USD front forks, aluminium swingarm, traction control, and dual-channel ABS.",
    assets: [],
  },
  {
    slug: "yamaha-rayzr-125-fi", brand: "yamaha", model: "RayZR 125 FI", generation: "Hybrid · Street Rally", type: "scooter", segment: "Sporty scooter", cc: 125, cooling: "air",
    tagline: "Sub-100 kg fuel-injected scooter with Smart Motor Generator hybrid assist for steep climbs.",
    quick: quick("8.2 PS", "10.3 Nm", "99 kg", "5.2 L"),
    specs: spec(
      ["Engine", "125 cc single, air-cooled Blue Core FI with SMG Hybrid"],
      ["Transmission", "CVT automatic"],
      ["Brakes", "190 mm front disc (or drum base) & rear drum with UBS"],
      ["Storage", "21 L under-seat storage"],
      ["Features", "Silent start, stop-start system, 12-inch front / 10-inch rear wheel"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "MAW Rides",
    nepalNotes: "Widely sold in Nepal across Drum, Disc, and Street Rally Hybrid editions (Street Rally adds knuckle guards and block-pattern tyres).",
    assets: [],
  },
  {
    slug: "yamaha-aerox-155", brand: "yamaha", model: "Aerox 155", generation: "VVA · Maxi-Scooter", type: "scooter", segment: "Maxi-scooter", cc: 155, cooling: "liquid",
    tagline: "155 cc liquid-cooled VVA maxi-scooter sharing its engine heart with the R15 and MT-15.",
    quick: quick("15 PS", "13.9 Nm", "126 kg", "5.5 L"),
    specs: spec(
      ["Engine", "155 cc single, SOHC 4-valve VVA, liquid-cooled FI"],
      ["Transmission", "CVT automatic"],
      ["Brakes", "230 mm front disc with single-channel ABS, 130 mm rear drum"],
      ["Wheels", "14-inch wheels with 140-section rear tyre"],
      ["Storage", "24.5 L under-seat storage"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "MAW Rides",
    nepalNotes: "One of Nepal's few liquid-cooled maxi-scooters; Version S adds smart-key keyless ignition and Y-Connect Bluetooth.",
    assets: [],
  },

  // Honda (Syakar Trading)
  {
    slug: "honda-dio-110", brand: "honda", model: "Dio 110", generation: "PGM-FI · BS6", type: "scooter", segment: "Urban scooter", cc: 110, cooling: "air",
    tagline: "Kathmandu's ubiquitous everyday scooter, now with silent eSP PGM-FI start and telescopic forks.",
    quick: quick("8.0 PS", "9.03 Nm", "103 kg", "5.3 L"),
    specs: spec(
      ["Engine", "109.51 cc single, fan-cooled eSP PGM-FI"],
      ["Transmission", "CVT automatic"],
      ["Brakes", "130 mm front & rear drum with CBS"],
      ["Suspension", "Telescopic front forks, 3-step adjustable rear shock"],
      ["Ground clearance", "160 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Syakar Trading Co.",
    nepalNotes: "BS6 PGM-FI version in Nepal replaced the older carburetted Dio 110, adding silent ACG starter, external fuel lid, and side-stand engine cut-off.",
    assets: [],
  },
  {
    slug: "honda-dio-125", brand: "honda", model: "Dio 125", generation: "PGM-FI · BS6", type: "scooter", segment: "Sporty scooter", cc: 124, cooling: "air",
    tagline: "Bigger 124 cc sibling to the Dio 110 with front disc brake, digital console, and Smart Key option.",
    quick: quick("8.28 PS", "10.4 Nm", "104 kg", "5.3 L"),
    specs: spec(
      ["Engine", "123.92 cc single, fan-cooled eSP PGM-FI"],
      ["Transmission", "CVT automatic"],
      ["Brakes", "190 mm front disc, 130 mm rear drum with CBS"],
      ["Suspension", "Telescopic front forks, 3-step adjustable rear shock"],
      ["Ground clearance", "171 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Syakar Trading Co.",
    nepalNotes: "Sold in Nepal in Standard and H-Smart (keyless fob) variants; 171 mm ground clearance handles broken city roads well.",
    assets: [],
  },
  {
    slug: "honda-shine-125", brand: "honda", model: "Shine 125", generation: "PGM-FI · BS6", type: "motorcycle", segment: "Executive commuter", cc: 125, cooling: "air",
    tagline: "Quiet, low-maintenance 125 cc commuter prized across the Terai and mid-hills for mileage.",
    quick: quick("10.57 PS", "10.3 Nm", "113 kg", "10.5 L"),
    specs: spec(
      ["Engine", "124.73 cc single, air-cooled eSP PGM-FI"],
      ["Gearbox", "5-speed"],
      ["Brakes", "240 mm front disc (or 130 mm drum) & 130 mm rear drum with CBS"],
      ["Suspension", "Telescopic front, 5-step hydraulic twin shocks"],
      ["Ground clearance", "162 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Syakar Trading Co.",
    nepalNotes: "BS6 Shine 125 in Nepal upgraded to a 5-speed gearbox and silent ACG starter; Syakar also stocks the sportier SP 125 on the same 123.94 cc platform.",
    assets: [],
  },
  {
    slug: "honda-xr-190l", brand: "honda", model: "XR 190L", generation: "PGM-FI Dual-Sport", type: "motorcycle", segment: "Dual-sport", cc: 184, cooling: "air",
    tagline: "Honda's official Nepal trail bike — light, tractable, and built for rural tracks and ghats.",
    quick: quick("15.6 PS", "15.7 Nm", "123 kg (dry)", "12 L"),
    specs: spec(
      ["Engine", "184.4 cc single, SOHC air-cooled PGM-FI"],
      ["Gearbox", "5-speed"],
      ["Brakes", "240 mm hydraulic front disc, 110 mm rear drum"],
      ["Suspension", "Long-travel telescopic front (161 mm), Pro-Link monoshock rear"],
      ["Ground clearance", "245 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Syakar Trading Co.",
    nepalNotes: "A Nepal-specific favourite officially sold by Syakar Trading (with 19-inch front / 17-inch rear spoked wheels and 12 L tank), rarely seen in Indian city showrooms.",
    assets: [],
  },
  {
    slug: "honda-cb350", brand: "honda", model: "H'ness CB350", generation: "PGM-FI · BS6", type: "motorcycle", segment: "Modern classic", cc: 348, cooling: "air",
    tagline: "Refined 348 cc long-stroke roadster with slip-assist clutch, traction control, and crisp thump.",
    quick: quick("21.07 PS", "30 Nm", "181 kg", "15 L"),
    specs: spec(
      ["Engine", "348.36 cc single, SOHC air-cooled PGM-FI"],
      ["Gearbox", "5-speed with assist & slipper clutch"],
      ["Brakes", "310 mm front & 240 mm rear disc, dual-channel ABS"],
      ["Suspension", "Telescopic front forks, twin hydraulic shocks rear"],
      ["Electronics", "HSTC traction control, hazard switch, dual-horn"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Syakar Trading Co.",
    nepalNotes: "Distributed by Syakar Trading alongside the sportier CB350RS (179 kg, 17-inch rear wheel, wider block tyre).",
    assets: [],
  },

  // TVS (Jagdamba Motors)
  {
    slug: "tvs-apache-rtr-160-4v", brand: "tvs", model: "Apache RTR 160 4V", generation: "RT-Fi · ABS", type: "motorcycle", segment: "Street sport", cc: 160, cooling: "oil",
    tagline: "Rev-happy 4-valve oil-cooled 160 cc street bike with Urban, Rain, and Sport ride modes.",
    quick: quick("17.55 PS", "14.73 Nm", "146 kg", "12 L"),
    specs: spec(
      ["Engine", "159.7 cc single, SOHC 4-valve oil-cooled RT-Fi"],
      ["Gearbox", "5-speed"],
      ["Brakes", "270 mm front & 200 mm rear petal disc (single/dual-channel ABS trims)"],
      ["Suspension", "Telescopic (or USD on newer top trim) front, Showa monoshock rear"],
      ["Features", "SmartXonnect Bluetooth, GTT (Glide Through Technology), ride modes"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Jagdamba Motors",
    nepalNotes: "Assembled and sold in Nepal across Drum, Double Disc, Special Edition, and USD/Dual-ABS variants.",
    assets: [],
  },
  {
    slug: "tvs-apache-rtr-200-4v", brand: "tvs", model: "Apache RTR 200 4V", generation: "RT-Fi · Dual ABS", type: "motorcycle", segment: "Street sport", cc: 198, cooling: "oil",
    tagline: "Track-tuned 198 cc oil-cooled streetfighter with adjustable forks, slipper clutch, and ride modes.",
    quick: quick("20.82 PS", "17.25 Nm", "152 kg", "12 L"),
    specs: spec(
      ["Engine", "197.75 cc single, SOHC 4-valve oil-cooled RT-Fi"],
      ["Gearbox", "5-speed with slipper clutch"],
      ["Brakes", "270 mm front & 240 mm rear petal disc, dual-channel ABS"],
      ["Suspension", "Preload-adjustable Showa telescopic front, monoshock rear"],
      ["Features", "Sport/Urban/Rain modes, adjustable levers, SmartXonnect"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Jagdamba Motors",
    nepalNotes: "Nepal lineup features the BS6 RT-Fi version with 3 ride modes, preload-adjustable Showa front forks, and dual-channel ABS.",
    assets: [],
  },
  {
    slug: "tvs-raider-125", brand: "tvs", model: "Raider 125", generation: "Fi · BS6", type: "motorcycle", segment: "Sport commuter", cc: 125, cooling: "oil",
    tagline: "Peppy 3-valve 125 cc commuter with split seat, monoshock, and under-seat cubby.",
    quick: quick("12.9 PS", "11.5 Nm", "123 kg", "10 L"),
    specs: spec(
      ["Engine", "124.8 cc single, 3-valve air-oil cooled FI"],
      ["Gearbox", "5-speed"],
      ["Brakes", "240 mm front disc (or drum), 130 mm rear drum with SBT"],
      ["Suspension", "Telescopic front, 5-step gas-charged monoshock rear"],
      ["Features", "ISG silent start, Eco/Power modes, reverse LCD or TFT console"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Jagdamba Motors",
    nepalNotes: "Popular in Nepal in Single-Seat, Split-Seat, and SmartXonnect/iGO variants.",
    assets: [],
  },
  {
    slug: "tvs-ntorq-125", brand: "tvs", model: "NTORQ 125", generation: "Race XP · RT-Fi", type: "scooter", segment: "Performance scooter", cc: 125, cooling: "air",
    tagline: "Nepal's go-to 125 cc performance scooter with 3-valve engine, 12-inch wheels, and Street/Race modes.",
    quick: quick("10.2 PS", "10.8 Nm", "116 kg", "5.8 L"),
    specs: spec(
      ["Engine", "124.8 cc single, 3-valve air-cooled RT-Fi"],
      ["Transmission", "CVT automatic"],
      ["Brakes", "220 mm front petal disc, 130 mm rear drum with SBT"],
      ["Wheels", "12-inch diamond-cut alloys front & rear"],
      ["Features", "SmartXonnect navigation, Street & Race modes (Race XP)"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Jagdamba Motors",
    nepalNotes: "Sold in Nepal across Drum, Disc, Race Edition (9.38 PS), Super Squad, and Race XP (10.2 PS) trims.",
    assets: [],
  },

  // Hero
  {
    slug: "hero-xpulse-200-4v", brand: "hero", model: "Xpulse 200 4V", generation: "BS6 · Standard / Pro", type: "motorcycle", segment: "Dual-sport", cc: 200, cooling: "oil",
    tagline: "Nepal's most popular trail bike: long-travel forks, 21-inch front wheel, and 4-valve oil-cooled engine.",
    quick: quick("18.9 bhp", "17.35 Nm", "159 kg", "13 L"),
    specs: spec(
      ["Engine", "199.6 cc single, 4-valve oil-cooled Xsens FI"],
      ["Gearbox", "5-speed"],
      ["Brakes", "276 mm front & 220 mm rear petal disc, 3-mode single-channel ABS"],
      ["Suspension", "37 mm telescopic (190 mm; Pro: 250 mm adjustable), 10-step monoshock"],
      ["Ground clearance", "220 mm (Standard) / 270 mm (Pro)"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "CG Motors (Hero MotoCorp Nepal)",
    nepalNotes: "Sold in Nepal in Standard (825 mm seat) and Pro/Rally-kit (891 mm seat, 161 kg, 270 mm clearance) trims with Road/Off-road/Rally ABS modes.",
    poster: "/posters/hero-xpulse-200-4v.jpg",
    assets: [{
      id: "xpulse-200-4v-glb", kind: "glb", label: "Drawn model", url: "/models/pangre/xpulse-200-4v.glb",
      licence: { source: "Drawn by pangre in code (scripts/draw-xpulse.mjs) from Hero's published dimensions and public photos; no logos", licence: "Project's own drawing", clearedForPublic: true },
      accuracy: "pangre drew this likeness in code to Hero's published figures for the Standard trim: 1,410 mm wheelbase, 825 mm seat, 220 mm ground clearance, 90/90-21 and 120/80-18 spoked wheels, 276 mm and 220 mm petal discs. Proportions and colours (Black Sports Red) were matched against Hero's side-on studio image, scaled by the wheelbase: black tank over a large red shroud, stepped seat, bronze header, angular silver muffler, silver swingarm and sump guard, red beak fender, tall windscreen. Surfaces are pangre's estimates, not Hero CAD data, so expect differences of a few centimetres, and no logos or graphics text are drawn. Every part is a separate piece, so part boundaries are exact.",
    }],
  },
  {
    slug: "hero-splendor-plus", brand: "hero", model: "Splendor+", generation: "i3S · FI", type: "motorcycle", segment: "Commuter", cc: 97, cooling: "air",
    tagline: "Simple, rugged 97 cc sloper-engine commuter built for maximum fuel economy and easy repairs.",
    quick: quick("8.02 PS", "8.05 Nm", "112 kg", "9.8 L"),
    specs: spec(
      ["Engine", "97.2 cc single, air-cooled OHC FI (sloper)"],
      ["Gearbox", "4-speed (all-up pattern)"],
      ["Brakes", "130 mm front & rear drum with IBS"],
      ["Suspension", "Telescopic front, 5-step adjustable twin shocks"],
      ["Features", "i3S idle stop-start, tubeless alloy wheels, kick & self start"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "CG Motors (Hero MotoCorp Nepal)",
    nepalNotes: "Long-time Nepal commuter staple; newer XTEC batches add digital meter with Bluetooth and LED DRL.",
    assets: [],
  },

  // KTM (HH Bajaj)
  {
    slug: "ktm-200-duke", brand: "ktm", model: "200 Duke", generation: "BS6 FI", type: "motorcycle", segment: "Streetfighter", cc: 200, cooling: "liquid",
    tagline: "High-revving liquid-cooled DOHC 200 cc trellis streetfighter with WP Apex USD forks.",
    quick: quick("25 PS", "19.3 Nm", "159 kg", "13.5 L"),
    specs: spec(
      ["Engine", "199.5 cc single, DOHC 4-valve, liquid-cooled FI"],
      ["Gearbox", "6-speed"],
      ["Brakes", "300 mm front & 230 mm rear disc, dual-channel Supermoto ABS"],
      ["Suspension", "43 mm WP Apex USD front forks, WP Apex monoshock"],
      ["Frame", "Steel split-trellis frame"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "HH Bajaj (Hansraj Hulaschand & Co.)",
    nepalNotes: "Flagship entry KTM in Nepal; BS6 models carry the larger 13.5 L tank, split-trellis frame, and Supermoto ABS.",
    assets: [],
  },
  {
    slug: "ktm-390-duke", brand: "ktm", model: "390 Duke", generation: "Gen 3 · BS6", type: "motorcycle", segment: "Streetfighter", cc: 399, cooling: "liquid",
    tagline: "Gen 3 LC4c 399 cc streetfighter with ride-by-wire, adjustable WP suspension, and quickshifter.",
    quick: quick("46 PS", "39 Nm", "171 kg", "15 L"),
    specs: spec(
      ["Engine", "398.7 cc single, DOHC 4-valve LC4c, liquid-cooled FI"],
      ["Gearbox", "6-speed with assist/slipper clutch & Quickshifter+"],
      ["Brakes", "320 mm radial front & 240 mm rear disc, Cornering & Supermoto ABS"],
      ["Suspension", "43 mm adjustable WP Apex open-cartridge USD front, offset monoshock"],
      ["Electronics", "5-inch TFT, Street/Rain/Track modes, MTC, Launch Control"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "HH Bajaj (Hansraj Hulaschand & Co.)",
    nepalNotes: "Gen 3 replaced the 373 cc Gen 2 in Nepal with the 398.7 cc LC4c engine, aluminium subframe, and offset rear shock.",
    assets: [],
  },
  {
    slug: "ktm-250-adventure", brand: "ktm", model: "250 Adventure", generation: "BS6", type: "motorcycle", segment: "Adventure tourer", cc: 249, cooling: "liquid",
    tagline: "Quarter-litre adventure tourer sharing WP long-travel hardware for Nepal's highways and gravel.",
    quick: quick("30 PS", "24 Nm", "177 kg", "14.5 L"),
    specs: spec(
      ["Engine", "248.8 cc single, DOHC 4-valve, liquid-cooled FI"],
      ["Gearbox", "6-speed with slipper clutch"],
      ["Brakes", "320 mm front & 230 mm rear disc, switchable Off-road ABS"],
      ["Suspension", "43 mm WP Apex USD (170 mm travel), WP Apex monoshock (177 mm)"],
      ["Ground clearance", "200 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "HH Bajaj (Hansraj Hulaschand & Co.)",
    nepalNotes: "Popular touring choice in Nepal sitting between the 200 Duke and 390 Adventure, with 19-inch front / 17-inch rear cast wheels.",
    assets: [],
  },

  // Triumph (HH Bajaj)
  {
    slug: "triumph-speed-400", brand: "triumph", model: "Speed 400", generation: "TR-Series · BS6", type: "motorcycle", segment: "Modern classic", cc: 398, cooling: "liquid",
    tagline: "Crisp 398 cc liquid-cooled British-designed roadster with big-piston USD forks and 40 PS punch.",
    quick: quick("40 PS", "37.5 Nm", "176 kg", "13 L"),
    specs: spec(
      ["Engine", "398.15 cc single, DOHC 4-valve TR-series, liquid-cooled FI"],
      ["Gearbox", "6-speed with torque-assist clutch"],
      ["Brakes", "300 mm radial front & 230 mm rear disc, dual-channel ABS"],
      ["Suspension", "43 mm USD big-piston front, external-reservoir monoshock rear"],
      ["Electronics", "Ride-by-wire throttle, switchable traction control, immobiliser"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "HH Bajaj (Hansraj Hulaschand & Co.)",
    nepalNotes: "Sold in Nepal by Hansraj Hulaschand alongside the longer-travel Scrambler 400 X.",
    assets: [],
  },

  // Suzuki (VG Automobiles)
  {
    slug: "suzuki-access-125", brand: "suzuki", model: "Access 125", generation: "FI · CBS", type: "scooter", segment: "Family scooter", cc: 124, cooling: "air",
    tagline: "Smooth, torquey 124 cc family scooter with generous under-seat space and external fuel fill.",
    quick: quick("8.42 PS", "10.2 Nm", "103 kg", "5.3 L"),
    specs: spec(
      ["Engine", "124.3 cc single, SOHC 2-valve air-cooled FI"],
      ["Transmission", "CVT automatic"],
      ["Brakes", "Front disc (SE/Connect) or drum & rear drum with CBS"],
      ["Storage", "24.4 L under-seat storage"],
      ["Ground clearance", "160 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "VG Automobiles (VG Suzuki)",
    nepalNotes: "Sold in Nepal across Standard, Special Edition (alloy + front disc), and Ride Connect Bluetooth trims.",
    assets: [],
  },
  {
    slug: "suzuki-burgman-street-125", brand: "suzuki", model: "Burgman Street 125", generation: "FI · CBS", type: "scooter", segment: "Maxi-scooter", cc: 124, cooling: "air",
    tagline: "Cruiser-styled 124 cc maxi-scooter with generous legroom, tall windscreen, and relaxed seating.",
    quick: quick("8.7 PS", "10.0 Nm", "110 kg", "5.5 L"),
    specs: spec(
      ["Engine", "124 cc single, SOHC 2-valve air-cooled FI"],
      ["Transmission", "CVT automatic"],
      ["Brakes", "Front disc & rear drum with CBS"],
      ["Storage", "21.5 L under-seat + front glovebox with USB socket"],
      ["Ground clearance", "160 mm"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "VG Automobiles (VG Suzuki)",
    nepalNotes: "Available in Nepal in Standard and EX (larger 12-inch rear wheel, silent start, auto stop-start) trims.",
    assets: [],
  },
  {
    slug: "suzuki-gixxer-155", brand: "suzuki", model: "Gixxer 155", generation: "FI · BS6", type: "motorcycle", segment: "Street naked", cc: 155, cooling: "air",
    tagline: "Composed, sharp-handling 155 cc air-cooled street bike with 41 mm front forks and LED headlamp.",
    quick: quick("13.6 PS", "13.8 Nm", "141 kg", "12 L"),
    specs: spec(
      ["Engine", "155 cc single, SOHC 2-valve SEP FI, air-cooled"],
      ["Gearbox", "5-speed"],
      ["Brakes", "Front & rear disc with single-channel ABS"],
      ["Suspension", "41 mm telescopic front forks, 7-step monoshock rear"],
      ["Tyres", "100/80-17 front, 140/60-R17 radial rear"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "VG Automobiles (VG Suzuki)",
    nepalNotes: "Sold in Nepal in BS6 FI single-channel ABS spec; shares its engine with the faired Gixxer SF 155.",
    assets: [],
  },

  // Crossfire
  {
    slug: "crossfire-tracker-250", brand: "crossfire", model: "Tracker 250", generation: "Dual-Sport", type: "motorcycle", segment: "Dual-sport", cc: 223, cooling: "air",
    tagline: "Lightweight 117 kg air-cooled trail bike widely seen on Nepal's hill trails and dirt tracks.",
    quick: quick("17 PS", "17 Nm", "117 kg", "7.5 L"),
    specs: spec(
      ["Engine", "223 cc single, 2-valve air-cooled (carburetted)"],
      ["Gearbox", "5-speed"],
      ["Brakes", "Hydraulic front & rear disc brakes"],
      ["Suspension", "Long-travel USD front forks, linkage monoshock rear"],
      ["Wheels", "21-inch front / 18-inch rear spoked wheels"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Crossfire Motorcycles Nepal",
    nepalNotes: "Entry-level dirt/dual-sport in Crossfire's Nepal range; simpler air-cooled 223 cc unit compared to the liquid-cooled HJ 250 enduro.",
    assets: [],
  },
  {
    slug: "crossfire-hj-250", brand: "crossfire", model: "HJ 250", generation: "Enduro · Liquid-Cooled", type: "motorcycle", segment: "Enduro", cc: 250, cooling: "liquid",
    tagline: "Liquid-cooled 4-valve 250 cc enduro machine built for serious Nepali dirt trails and rallies.",
    quick: quick("25.83 PS", "22.5 Nm", "118 kg", "7.5 L"),
    specs: spec(
      ["Engine", "249.6 cc single, SOHC 4-valve with balancer, liquid-cooled"],
      ["Gearbox", "6-speed"],
      ["Brakes", "Hydraulic front & rear petal disc brakes"],
      ["Suspension", "Adjustable inverted USD front forks, linkage monoshock rear"],
      ["Wheels", "21-inch front / 18-inch rear (or 17-inch Supermoto trim)"],
    ),
    specStatus: "unverified", specSource: SOURCE_NEPAL,
    distributor: "Crossfire Motorcycles Nepal",
    nepalNotes: "Offered in Nepal in Standard Enduro, CNC Enhanced, and Supermoto trims.",
    assets: [],
  },

  /* ---------- Open models: freely licensed shapes, not a specific bike ---------- */

  openModel({
    slug: "open-street-motorcycle", model: "Street motorcycle", type: "motorcycle", segment: "Generic naked", cc: 0,
    tagline: "A freely licensed street bike model, not a specific make or model.",
    file: "street-motorcycle",
    credit: "vinish.dev — free motorcycle models",
    described: "An orange-and-graphite naked roadster with a trellis frame and a liquid-cooled twin.",
  }),
  openModel({
    slug: "open-cafe-racer", model: "Cafe racer", type: "motorcycle", segment: "Generic retro", cc: 0,
    tagline: "A freely licensed retro model, not a specific make or model.",
    file: "cafe-racer",
    credit: "vinish.dev — free motorcycle models",
    described: "A retro air-cooled twin with wire wheels and a humped seat.",
  }),
  openModel({
    slug: "open-scooter", model: "Scooter", type: "scooter", segment: "Generic step-through", cc: 0,
    tagline: "A freely licensed scooter model, not a specific make or model.",
    file: "scooter",
    credit: "vinish.dev — free motorcycle models",
    described: "A modern step-through scooter with a legshield, small cast wheels and a swing-unit engine.",
  }),
];

/* ---------- Queries (stand-in for the repository layer) ---------- */

export function getManufacturer(slug: string) {
  return MANUFACTURERS.find((m) => m.slug === slug);
}

export function getBike(slug: string) {
  return BIKES.find((b) => b.slug === slug);
}

export function bikesByBrand(brand: string) {
  return BIKES.filter((b) => b.brand === brand);
}

/** Whether a real 3D mesh exists for this bike. */
export function hasModel(b: Pick<Bike, "assets">) {
  return b.assets.length > 0;
}

export function toSummary(b: Bike): BikeSummary {
  const { slug, brand, model, generation, type, segment, tagline, cc, cooling, quick, poster, distributor } = b;
  return { slug, brand, model, generation, type, segment, tagline, cc, cooling, quick, hasModel: hasModel(b), poster, distributor };
}

export function bikeTitle(b: Bike) {
  const m = getManufacturer(b.brand);
  return `${m?.name ?? ""} ${b.model}${b.generation ? ` ${b.generation}` : ""}`.trim();
}

/**
 * A bike to open when the user hasn't picked one, e.g. "see this part in 3D"
 * from the parts guide. Always prefers a bike that actually has a mesh.
 */
export function demoBikeSlug(type: Bike["type"]) {
  const ofType = BIKES.filter((b) => b.type === type);
  return (ofType.find(hasModel) ?? ofType[0] ?? BIKES.find(hasModel) ?? BIKES[0]).slug;
}

/**
 * Closest freely-licensed generic 3D reference for a bike whose own mesh is
 * pending, so riders can still inspect comparable drivetrain parts in 3D.
 */
export function referenceModelSlug(bike: Pick<Bike, "type" | "segment">) {
  if (bike.type === "scooter") return "open-scooter";
  if (/retro|classic|cruiser/i.test(bike.segment)) return "open-cafe-racer";
  // Trail bikes: the drawn Xpulse shares their long-travel, spoked, high-fender layout.
  if (/dual-sport|enduro/i.test(bike.segment)) return "hero-xpulse-200-4v";
  return "open-street-motorcycle";
}
