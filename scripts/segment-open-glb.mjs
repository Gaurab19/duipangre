#!/usr/bin/env node
/**
 * Offline asset pipeline: split a coarse "six-mesh" bike GLB into real parts.
 *
 *   node scripts/segment-open-glb.mjs <in.glb> <out.glb> <motorcycle|scooter> [--debug]
 *
 * The vinish.dev open models ship as six nodes (Body, Fork, Wheel_Front,
 * Swingarm, Wheel_Rear, Side_Stand), so the whole engine, tank, seat, exhaust
 * and lights are one "Body". Their materials are well named, though
 * (Engine_Black, Exhaust, Seat_Black, Radiator, Lamp_Red…), so we can recover parts:
 *
 *  1. Bake each node's world transform into its vertices, and rotate the bike
 *     to the app convention: +x forward, +y up, +z rider's right, metres.
 *  2. Split every primitive into connected pieces (vertices welded by position,
 *     because hard edges split vertices).
 *  3. Classify each whole piece from its material, its source node and where it
 *     sits relative to the wheels. Pieces whose material says nothing (bolts,
 *     plain steel, rubber) join the nearest classified piece from the same node.
 *  4. Write one node per part, named with the standard mesh names
 *     (src/features/explorer/meshMap.ts), one primitive per material.
 *     Materials and textures are kept untouched.
 *
 * Rules are heuristics for this family of models; the app labels the regions
 * as approximate. `--debug` prints every part with its pieces and materials.
 */
import { NodeIO } from "@gltf-transform/core";

const [, , input, output, kind, flag] = process.argv;
if (!input || !output || !["motorcycle", "scooter"].includes(kind)) {
  console.error("usage: segment-open-glb.mjs <in.glb> <out.glb> <motorcycle|scooter> [--debug]");
  process.exit(1);
}
const DEBUG = flag === "--debug";
const SCOOTER = kind === "scooter";

/* ---------- small vector helpers (column-major 4x4, as glTF stores them) ---------- */
const apply = (m, x, y, z) => [
  m[0] * x + m[4] * y + m[8] * z + m[12],
  m[1] * x + m[5] * y + m[9] * z + m[13],
  m[2] * x + m[6] * y + m[10] * z + m[14],
];
const applyDir = (m, x, y, z) => {
  const v = [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
  const l = Math.hypot(...v) || 1;
  return v.map((c) => c / l);
};
// Source models face +z. Rotate +90° about y: (x, y, z) -> (z, y, -x), so +z becomes +x (forward).
const toApp = ([x, y, z]) => [z, y, -x];

const io = new NodeIO();
const doc = await io.read(input);
const root = doc.getRoot();
const buffer = root.listBuffers()[0];
const scene = root.listScenes()[0];

/* ---------- 1–2. collect pieces in world space ---------- */
/** @type {{ src: string, material: any, mat: string, prim: any, tris: number[], box: number[][], c: number[] }[]} */
const pieces = [];
const oldNodes = [];
const worldPos = new Map(); // prim -> Float32Array of app-space positions
const worldNrm = new Map();

for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  oldNodes.push(node);
  const m = node.getWorldMatrix();
  for (const prim of mesh.listPrimitives()) {
    const posA = prim.getAttribute("POSITION");
    const n = posA.getCount();
    const P = new Float32Array(n * 3);
    const tmp = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      posA.getElement(i, tmp);
      P.set(toApp(apply(m, ...tmp)), i * 3);
    }
    worldPos.set(prim, P);
    const nrmA = prim.getAttribute("NORMAL");
    if (nrmA) {
      const N = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        nrmA.getElement(i, tmp);
        N.set(toApp(applyDir(m, ...tmp)), i * 3);
      }
      worldNrm.set(prim, N);
    }

    const index = prim.getIndices()?.getArray() ?? Uint32Array.from({ length: n }, (_, i) => i);
    // Weld by position so faces split along hard edges still count as one piece.
    const key = new Int32Array(n);
    const seen = new Map();
    for (let i = 0; i < n; i++) {
      const k = `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`;
      if (!seen.has(k)) seen.set(k, i);
      key[i] = seen.get(k);
    }
    const parent = Int32Array.from({ length: n }, (_, i) => i);
    const find = (a) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
    for (let t = 0; t < index.length; t += 3) {
      const a = find(key[index[t]]);
      parent[find(key[index[t + 1]])] = a;
      parent[find(key[index[t + 2]])] = find(a);
    }
    const groups = new Map();
    for (let t = 0; t < index.length; t += 3) {
      const r = find(key[index[t]]);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(index[t], index[t + 1], index[t + 2]);
    }
    const material = prim.getMaterial();
    for (const tris of groups.values()) {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (const v of tris) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], P[v * 3 + a]); max[a] = Math.max(max[a], P[v * 3 + a]); }
      pieces.push({ src: node.getName(), material, mat: material?.getName() ?? "", prim, tris, box: [min, max], c: min.map((v, a) => (v + max[a]) / 2) });
    }
  }
}

/* ---------- reference geometry: wheels ---------- */
const span = (src) => {
  const ps = pieces.filter((p) => p.src === src);
  const min = [0, 1, 2].map((a) => Math.min(...ps.map((p) => p.box[0][a])));
  const max = [0, 1, 2].map((a) => Math.max(...ps.map((p) => p.box[1][a])));
  return { min, max, c: min.map((v, a) => (v + max[a]) / 2), r: (max[1] - min[1]) / 2 };
};
const wf = span("Wheel_Front");
const wr = span("Wheel_Rear");
const all = { min: [0, 1, 2].map((a) => Math.min(...pieces.map((p) => p.box[0][a]))), max: [0, 1, 2].map((a) => Math.max(...pieces.map((p) => p.box[1][a]))) };
const H = all.max[1] - all.min[1];
const xMid = (wf.c[0] + wr.c[0]) / 2;
if (wf.c[0] < wr.c[0]) throw new Error("Front wheel is behind the rear wheel: the source orientation is not +z forward.");

/* ---------- 3. classify ---------- */
const is = (p, ...names) => names.some((n) => p.mat.startsWith(n));
const PAINT = ["Paint_"];
const LAMP_GLASS = ["Lens", "Reflector", "Bulb", "Lamp_LED"];
const ENGINE = ["Engine_Black", "Cast", "Cast_Black", "Gasket"];

const ext = (p) => [0, 1, 2].map((i) => p.box[1][i] - p.box[0][i]);

/** A thin arc over either wheel: a mudguard, whatever it's made of. */
function overWheel(p) {
  const [dx, dy, dz] = ext(p);
  if (is(p, "Frame_", "Seat_", "Seam")) return false;
  return [wf, wr].some(
    (w) =>
      Math.abs(p.c[0] - w.c[0]) < w.r * 1.1 &&
      p.box[0][1] > w.c[1] - 0.05 &&
      p.box[1][1] < w.max[1] + 0.2 &&
      dx > w.r * 0.8 && dy < 0.4 && dz < 0.24,
  );
}

/** Rules from shape and position, for pieces whose material doesn't say what they are. */
function byShape(p) {
  const [cx, cy, cz] = p.c;
  const [dx, dy, dz] = ext(p);
  if (overWheel(p)) return "mudguards";
  // Exhaust: a long, low, round-ish bright-metal tube (flat engine covers fail the min-thickness test).
  const tubeMat = is(p, "Chrome", "Polished", "Steel_Brushed", "Exhaust");
  if (tubeMat && dx > (SCOOTER ? 0.2 : 0.3) && Math.min(dy, dz) > 0.06 && dz < 0.2 && cy < wr.c[1] + 0.15)
    return SCOOTER || cx < xMid - 0.1 ? "muffler" : "exhaust_header";
  // Rear shocks: tall, slim pieces just ahead of the rear axle, between it and the seat.
  if (!is(p, "Frame_", "Paint_") && dy > 0.15 && dx < 0.16 && dz < 0.12 &&
      cx > wr.c[0] - 0.05 && cx < wr.c[0] + 0.4 && cy > wr.c[1] && cy < wr.c[1] + 0.45 && (SCOOTER || Math.abs(cz) > 0.06))
    return "rear_shock";
  // Scooter floor: a wide flat panel low down between the wheels.
  if (SCOOTER && dy < 0.12 && dx > 0.25 && dz > 0.25 && cx < wf.c[0] - wf.r && cx > wr.c[0] + wr.r && cy < all.min[1] + H * 0.4)
    return "floorboard";
  return null;
}

function classify(p) {
  const [cx, cy] = p.c;
  switch (p.src) {
    case "Side_Stand":
      return "side_stand";
    case "Wheel_Front":
      return is(p, "Disc") ? "front_brake" : "front_wheel";
    case "Wheel_Rear":
      if (is(p, "Disc")) return "rear_brake";
      if (!SCOOTER && is(p, "Chain")) return "chain";
      return "rear_wheel";
    case "Fork":
      if (is(p, "Caliper", "Pad")) return "front_brake";
      if (is(p, "Mirror")) return "mirrors";
      if (is(p, "Dials")) return "instrument_cluster";
      if (is(p, "Lamp_Amber")) return "indicators";
      if (is(p, ...LAMP_GLASS)) return "headlamp";
      if (is(p, "Bar", "Grip", "Switch_")) return "handlebar";
      if (is(p, "Reservoir")) return "brake_master";
      if (is(p, "Fork_Gold", "Fork_Slide", "Seal")) return "front_fork";
      if (overWheel(p)) return "mudguards";
      if (is(p, ...PAINT)) return cy < wf.max[1] + 0.12 ? "mudguards" : SCOOTER ? "body_panels" : "headlamp";
      return null;
    case "Swingarm":
      if (is(p, "Chain")) return SCOOTER ? null : "chain";
      if (is(p, "Disc", "Caliper", "Pad")) return "rear_brake";
      if (is(p, "Spring_")) return "rear_shock";
      if (SCOOTER) {
        if (is(p, "Exhaust")) return "muffler";
        if (is(p, "Filter")) return "air_filter";
        if (is(p, ...ENGINE)) return "cvt_case";
        return byShape(p);
      }
      if (is(p, "Frame_", "Alloy_Black")) return "swingarm";
      return null;
    case "Body":
    default:
      if (is(p, "Seat_", "Seam")) return "seat";
      // Knee pads: rubber high up on the flanks of the tank.
      if (!SCOOTER && is(p, "Rubber") && cy > all.min[1] + H * 0.7 && cx > xMid - 0.3 && cx < wf.c[0] - 0.15) return "fuel_tank";
      if (is(p, "Radiator")) return "radiator";
      if (is(p, "Filter")) return "air_filter";
      if (is(p, "Spring_")) return "rear_shock";
      if (is(p, "Mirror")) return "mirrors";
      if (is(p, "Dials")) return "instrument_cluster";
      if (is(p, "Bar", "Grip", "Switch_")) return "handlebar";
      if (is(p, "Lamp_Red")) return "taillamp";
      if (is(p, "Lamp_Amber")) return "indicators";
      if (is(p, ...LAMP_GLASS)) return cx > xMid ? "headlamp" : "taillamp";
      if (is(p, "Exhaust")) return SCOOTER || cx < xMid - 0.1 ? "muffler" : "exhaust_header";
      if (is(p, "Plate")) return "body_panels";
      if (is(p, ...ENGINE)) return SCOOTER ? "cvt_case" : "engine"; // split by height below
      {
        const shaped = byShape(p);
        if (shaped) return shaped;
      }
      if (is(p, ...PAINT)) {
        if (SCOOTER) return "body_panels";
        // A tank sits high, behind the steering head and ahead of the seat.
        if (cy > all.min[1] + H * 0.6 && cx > xMid - 0.25 && cx < wf.c[0] - 0.15) return "fuel_tank";
        return "body_panels";
      }
      if (is(p, "Frame_")) return !SCOOTER && cx < wr.c[0] + 0.35 && cy > all.min[1] + H * 0.55 ? "subframe" : "frame";
      // Footpeg rubbers: small, low and out to the side (long rubber pieces are hoses).
      const longest = Math.max(...[0, 1, 2].map((i) => p.box[1][i] - p.box[0][i]));
      if (!SCOOTER && is(p, "Rubber") && longest < 0.14 && cy < all.min[1] + H * 0.42 && Math.abs(p.c[2]) > 0.1) return "footpegs";
      return null;
  }
}

for (const p of pieces) p.part = classify(p);

if (DEBUG && process.env.DUMP) {
  // DUMP=1: list the big pieces, to tune rules against a new model.
  for (const p of pieces) {
    const e = [0, 1, 2].map((i) => +(p.box[1][i] - p.box[0][i]).toFixed(2));
    if (Math.max(...e) > 0.2) console.log("  piece", p.src.padEnd(11), p.mat.padEnd(14), String(p.part).padEnd(16), "c", p.c.map((v) => +v.toFixed(2)), "ext", e);
  }
  console.log("  wheels", { front: wf.c.map((v) => +v.toFixed(2)), rear: wr.c.map((v) => +v.toFixed(2)), r: +wr.r.toFixed(2), H: +H.toFixed(2) });
}

// The engine material covers the whole motor: split it by height into head, barrel and cases.
if (!SCOOTER) {
  const eng = pieces.filter((p) => p.part === "engine");
  const lo = Math.min(...eng.map((p) => p.box[0][1]));
  const hi = Math.max(...eng.map((p) => p.box[1][1]));
  for (const p of eng) {
    const t = (p.c[1] - lo) / (hi - lo || 1);
    p.part = t > 0.7 ? "cylinder_head" : t > 0.45 ? "cylinder" : "crankcase";
  }
}

// Pieces with an uninformative material join the nearest classified piece from the same node.
const gap = (a, b) => Math.hypot(...[0, 1, 2].map((i) => Math.max(0, a.box[0][i] - b.box[1][i], b.box[0][i] - a.box[1][i])));
const FALLBACK = { Body: SCOOTER ? "body_panels" : "frame", Fork: "front_fork", Swingarm: SCOOTER ? "cvt_case" : "swingarm" };
const anchors = pieces.filter((p) => p.part);
for (const p of pieces.filter((q) => !q.part)) {
  let best = null, bestD = Infinity;
  for (const a of anchors) {
    if (a.src !== p.src) continue;
    // Touching matters most, but between touching candidates prefer the one whose centre is
    // closer: fins between an exhaust pipe and a cylinder belong to the cylinder.
    const d = gap(p, a) + 0.15 * Math.hypot(...[0, 1, 2].map((i) => p.c[i] - a.c[i]));
    if (d < bestD) { bestD = d; best = a; }
  }
  p.part = best && gap(p, best) < 0.06 ? best.part : FALLBACK[p.src] ?? "frame";
}

/* ---------- 4. rebuild: one node per part, one primitive per material ---------- */
const byPart = new Map();
for (const p of pieces) {
  if (!byPart.has(p.part)) byPart.set(p.part, new Map());
  const mats = byPart.get(p.part);
  const k = `${p.mat}|${pieces.indexOf(p) >= 0 ? root.listMaterials().indexOf(p.material) : ""}|${root.listAccessors().indexOf(p.prim.getAttribute("POSITION"))}`;
  if (!mats.has(k)) mats.set(k, { material: p.material, prim: p.prim, tris: [] });
  mats.get(k).tris.push(...p.tris);
}

const oldAccessors = new Set();
const oldMeshes = new Set();
for (const n of oldNodes) {
  const mesh = n.getMesh();
  oldMeshes.add(mesh);
  for (const prim of mesh.listPrimitives()) {
    for (const a of prim.listAttributes()) oldAccessors.add(a);
    if (prim.getIndices()) oldAccessors.add(prim.getIndices());
  }
}

const report = [];
for (const [part, mats] of [...byPart.entries()].sort()) {
  const mesh = doc.createMesh(part);
  let triCount = 0;
  for (const { material, prim, tris } of mats.values()) {
    // Compact the vertices this part uses from the source primitive.
    const remap = new Map();
    const order = [];
    const idx = new Uint32Array(tris.length);
    tris.forEach((v, i) => {
      if (!remap.has(v)) { remap.set(v, order.length); order.push(v); }
      idx[i] = remap.get(v);
    });
    const out = doc.createPrimitive().setMaterial(material).setMode(prim.getMode());
    for (const semantic of prim.listSemantics()) {
      const src = prim.getAttribute(semantic);
      const size = src.getElementSize();
      const source =
        semantic === "POSITION" ? worldPos.get(prim) : semantic === "NORMAL" ? worldNrm.get(prim) : src.getArray();
      const Ctor = source.constructor;
      const arr = new Ctor(order.length * size);
      order.forEach((v, i) => { for (let a = 0; a < size; a++) arr[i * size + a] = source[v * size + a]; });
      // Tangents would need the same rotation as normals; none of these models carry them.
      if (semantic === "TANGENT") continue;
      out.setAttribute(
        semantic,
        doc.createAccessor().setType(src.getType()).setArray(arr).setNormalized(src.getNormalized()).setBuffer(buffer),
      );
    }
    const small = order.length < 65536;
    out.setIndices(doc.createAccessor().setType("SCALAR").setArray(small ? Uint16Array.from(idx) : idx).setBuffer(buffer));
    mesh.addPrimitive(out);
    triCount += tris.length / 3;
  }
  scene.addChild(doc.createNode(part).setMesh(mesh));
  const ps = pieces.filter((p) => p.part === part);
  report.push({ part, pieces: ps.length, triangles: triCount, materials: [...new Set(ps.map((p) => p.mat))].join(" ") });
}

for (const n of oldNodes) n.dispose();
for (const m of oldMeshes) { m.listPrimitives().forEach((p) => p.dispose()); m.dispose(); }
for (const a of oldAccessors) a.dispose();

await io.write(output, doc);

console.log(`${input} -> ${output}: ${pieces.length} pieces into ${byPart.size} parts`);
for (const r of report) console.log(`  ${r.part.padEnd(20)} ${String(r.pieces).padStart(4)} pieces ${String(r.triangles).padStart(6)} tris${DEBUG ? `  [${r.materials}]` : ""}`);

// --debug: also write <out>.debug.glb with one flat colour per part, to check the regions by eye.
if (DEBUG) {
  const debugPath = output.replace(/\.glb$/, ".debug.glb");
  const parts = root.listNodes().filter((n) => n.getMesh());
  parts.forEach((n, i) => {
    const hue = (i * 137.508) % 360; // golden-angle hues stay distinct
    const [r, g, b] = hsl(hue, 0.75, 0.5);
    const mat = doc.createMaterial(`debug_${n.getName()}`).setBaseColorFactor([r, g, b, 1]).setRoughnessFactor(0.6).setMetallicFactor(0);
    n.getMesh().listPrimitives().forEach((p) => p.setMaterial(mat));
    console.log(`  debug colour ${n.getName().padEnd(20)} hsl(${hue.toFixed(0)}, 75%, 50%)`);
  });
  await io.write(debugPath, doc);
  console.log(`  wrote ${debugPath}`);
}

function hsl(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  // glTF colour factors are linear; convert from sRGB.
  return [f(0), f(8), f(4)].map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
}
