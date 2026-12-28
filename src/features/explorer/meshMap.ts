/**
 * Standard mesh-name -> component-ID mapping.
 *
 * This is the "mesh_mappings" concept from the architecture plan. Any 3D asset
 * (a GLB from our asset pipeline, or one exported from Blender) whose nodes use these
 * names becomes clickable automatically. In the database version this table
 * will be stored per asset version, so a specific GLB can override names.
 *
 * Naming convention for 3D artists: snake_case, one node per component,
 * e.g. "fuel_tank", "front_fork". Suffixes like ".001" or "_left" are ignored.
 */
export const STANDARD_MESH_MAP: Record<string, string> = {
  front_wheel: "front-wheel",
  rear_wheel: "rear-wheel",
  // Word order varies by exporter ("Wheel_Front" is as common as "front_wheel").
  wheel_front: "front-wheel",
  wheel_rear: "rear-wheel",
  wheel_f: "front-wheel",
  wheel_r: "rear-wheel",
  front_brake: "front-brake",
  rear_brake: "rear-brake",
  brake_master: "brake-master",
  abs_ring: "abs",
  front_fork: "front-forks",
  fork: "front-forks",
  forks: "front-forks",
  front_suspension: "front-forks",
  steering_head: "steering-head",
  handlebar: "handlebar",
  levers: "levers",
  mirrors: "mirrors",
  frame: "frame",
  subframe: "subframe",
  swingarm: "swingarm",
  rear_shock: "rear-shock",
  fuel_tank: "fuel-tank",
  seat: "seat",
  body_panels: "bodywork",
  body: "bodywork",
  bodywork: "bodywork",
  fairing: "fairing",
  mudguards: "mudguards",
  floorboard: "floorboard",
  crankcase: "crankcase",
  clutch_cover: "clutch",
  stator_cover: "stator",
  cylinder: "cylinder",
  cylinder_head: "cylinder-head",
  spark_plug: "spark-plug",
  piston: "piston",
  gearbox: "gearbox",
  oil_filter: "oil-filter",
  kick_starter: "kick-starter",
  radiator: "radiator",
  oil_cooler: "oil-cooler",
  air_filter: "air-filter",
  throttle_body: "fuel-injector",
  exhaust_header: "exhaust-header",
  muffler: "muffler",
  chain: "chain",
  front_sprocket: "front-sprocket",
  rear_sprocket: "rear-sprocket",
  cvt_case: "cvt",
  cvt_clutch: "centrifugal-clutch",
  battery: "battery",
  ecu: "ecu",
  regulator: "regulator",
  headlamp: "headlamp",
  taillamp: "taillamp",
  indicators: "indicators",
  instrument_cluster: "instrument-cluster",
  horn: "horn",
  side_stand: "side-stand",
  footpegs: "footpegs",
  gear_lever: "gear-lever",
  brake_pedal: "brake-pedal",
};

/** Normalise a node name from a DCC tool ("Fuel_Tank.001", "front_fork_left") to a map key. */
export function resolveMeshName(raw: string, map: Record<string, string> = STANDARD_MESH_MAP): string | undefined {
  let n = raw.toLowerCase().replace(/[\s-]+/g, "_").replace(/\.\d+$/, "");
  if (map[n]) return map[n];
  n = n.replace(/_(left|right|l|r|\d+)$/, "");
  return map[n];
}
