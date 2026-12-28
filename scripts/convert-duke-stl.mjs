#!/usr/bin/env node
/**
 * Offline asset pipeline: supplied KTM Duke STL  ->  segmented, painted GLB.
 *
 *   node scripts/convert-duke-stl.mjs public/models/duke/duke.stl public/models/duke/duke.glb [--debug]
 *
 * Why offline: an STL is one "triangle soup" with no parts, colours or smooth
 * normals. Doing this work once at build time keeps the browser fast and lets
 * the app load the result like any other GLB (same mesh-naming contract a
 * Blender export would follow — see src/features/explorer/meshMap.ts).
 *
 * Steps
 *  1. Weld duplicate vertices, then find connected components (union–find).
 *     Each component is a real modelled piece: a bolt, a rim, a panel.
 *  2. Classify every *whole* component into a part region (fuel_tank, frame…)
 *     from its position — so paint never changes in the middle of a piece.
 *  3. Pick a material per component (tyre vs rim vs disc, bolts, etc.).
 *  4. Rebuild smooth normals with a crease angle (soft curves, sharp edges).
 *  5. Export a binary glTF with nodes named by region.
 *
 * Regions and paint are heuristics for this one model; they are approximate
 * and are labelled as such in the app.
 */
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const [, , input, output, flag] = process.argv;
if (!input || !output) {
  console.error("usage: convert-duke-stl.mjs <in.stl> <out.glb> [--debug]");
  process.exit(1);
}
const DEBUG = flag === "--debug";

/* ---------- 1. load, orient, weld, components ---------- */
const buf = readFileSync(input);
let geo = new STLLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
geo.deleteAttribute("normal");
// Source has its length along z. App convention: +x front, +y up, +z rider's right, metres.
geo.rotateY(Math.PI / 2);
geo.computeBoundingBox();
{
  const bb = geo.boundingBox;
  const size = bb.getSize(new THREE.Vector3());
  const s = 2.0 / Math.max(size.x, size.y, size.z); // ~2 m long bike
  geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  geo.scale(s, s, s);
}
geo = mergeVertices(geo, 1e-5);
const pos = geo.getAttribute("position");
const idx = geo.index.array;
const nV = pos.count;

const parent = new Int32Array(nV).map((_, i) => i);
const find = (a) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
for (let t = 0; t < idx.length; t += 3) {
  const a = find(idx[t]);
  parent[find(idx[t + 1])] = a;
  parent[find(idx[t + 2])] = a;
}

/** @type {Map<number, {tris:number[], min:THREE.Vector3, max:THREE.Vector3, c:THREE.Vector3}>} */
const comps = new Map();
const v = new THREE.Vector3();
for (let t = 0; t < idx.length; t += 3) {
  const r = find(idx[t]);
  let c = comps.get(r);
  if (!c) comps.set(r, (c = { tris: [], min: new THREE.Vector3(Infinity, Infinity, Infinity), max: new THREE.Vector3(-Infinity, -Infinity, -Infinity) }));
  c.tris.push(t);
  for (let k = 0; k < 3; k++) {
    v.fromBufferAttribute(pos, idx[t + k]);
    c.min.min(v);
    c.max.max(v);
  }
}
const list = [...comps.values()].map((c) => ({ ...c, c: c.min.clone().add(c.max).multiplyScalar(0.5), size: c.max.clone().sub(c.min) }));

/* ---------- 2. find the wheels (big round, thin pieces) ---------- */
const tyreLike = list
  // A tyre is big, round in side view, thin across, and touches the ground.
  .filter((c) => c.size.x > 0.45 && Math.abs(c.size.x / c.size.y - 1) < 0.08 && c.size.z < 0.3 && c.min.y < 0.03)
  .sort((a, b) => b.tris.length - a.tris.length);
const front = tyreLike.filter((c) => c.c.x > 0).sort((a, b) => b.size.x - a.size.x)[0];
const rear = tyreLike.filter((c) => c.c.x < 0).sort((a, b) => b.size.x - a.size.x)[0];
if (!front || !rear) throw new Error("Could not locate both wheels");
const wheels = [
  { name: "front", c: front.c, R: front.size.x / 2 },
  { name: "rear", c: rear.c, R: rear.size.x / 2 },
];
console.log("wheels", wheels.map((w) => `${w.name} c=(${w.c.x.toFixed(2)},${w.c.y.toFixed(2)}) R=${w.R.toFixed(3)}`).join("  "));

function meanRadius(comp, w) {
  let sum = 0, n = 0;
  for (const t of comp.tris) for (let k = 0; k < 3; k++) {
    v.fromBufferAttribute(pos, idx[t + k]);
    sum += Math.hypot(v.x - w.c.x, v.y - w.c.y);
    n++;
  }
  return sum / n / w.R;
}

/* ---------- 3. classify each component ---------- */
// Coordinates below are in the 2 m normalised space: x front→+, y up, z right→+.
function region(c) {
  const { x, y, z } = c.c;
  const az = Math.abs(z);
  const small = c.tris.length < 60;
  const dims = [c.size.x, c.size.y, c.size.z].sort((p, q) => p - q);
  const tube = dims[2] / Math.max(dims[0], 1e-4) > 5 && dims[0] < 0.045; // long and thin

  for (const w of wheels) {
    const inside =
      c.min.x > w.c.x - w.R * 1.04 && c.max.x < w.c.x + w.R * 1.04 &&
      c.min.y > w.c.y - w.R * 1.04 && c.max.y < w.c.y + w.R * 1.04 &&
      az < 0.16;
    if (!inside) continue;
    const span = Math.max(c.size.x, c.size.y) / (2 * w.R);
    const mr = meanRadius(c, w);
    if (span > 0.9 && mr > 0.86) return { region: `${w.name}_wheel`, mat: "tyre" };
    // Brake discs and calipers sit off the wheel's centre plane; rims and spokes sit on it.
    if (az > 0.04 && span > 0.38 && c.size.z < 0.05) return { region: `${w.name}_brake`, mat: "disc" }; // wavy discs are a bit thicker
    if (az > 0.04 && c.tris.length > 60 && span < 0.5) return { region: `${w.name}_brake`, mat: "caliper" };
    if (span > 0.55) return { region: `${w.name}_wheel`, mat: "rim" };
    return { region: `${w.name}_wheel`, mat: small ? "bolt" : "hub" };
  }

  const fw = wheels[0];
  // Front mudguard: hugs the top of the front tyre.
  if (Math.abs(x - fw.c.x) < fw.R && y > fw.c.y + fw.R * 0.5 && c.max.y < fw.c.y + fw.R * 1.4 && c.size.x > 0.12 && c.size.y < 0.3 && az < 0.13)
    return { region: "mudguards", mat: "satinBlack" };
  // Headlamp: the mask and lens at the very front, above the mudguard.
  if (x > 0.7 && y > 0.5 && y < 0.9 && c.size.y < 0.35) return { region: "headlamp", mat: c.size.z < 0.04 && az < 0.06 && !small ? "lens" : small ? "black" : "orange" };
  if (y > 0.95 && az > 0.12) return { region: "mirrors", mat: "black" };
  if (y > 0.86 && x > 0.4) return { region: "handlebar", mat: small ? "bolt" : "black" };
  // Tail: lamp + cowl at the back.
  if (x < -0.85 && y > 0.55) return { region: small ? "taillamp" : "body_panels", mat: small ? "lampRed" : "orange" };
  // Seat pad: the long piece behind the tank.
  if (y > 0.62 && x < -0.05 && x > -0.85 && c.size.x > 0.22 && az < 0.12 && c.size.y < 0.25) return { region: "seat", mat: "seat" };
  if (x > 0.46 && y > 0.4) return { region: "front_fork", mat: c.size.y > 0.25 ? "forkTube" : small ? "bolt" : "black" };
  if (x < -0.15 && x > -0.75 && y < 0.5 && c.size.x > 0.25 && az < 0.13) return { region: "swingarm", mat: "satinBlack" };
  if (x < -0.4 && y < 0.55 && az > 0.06 && c.size.x > 0.12) return { region: "muffler", mat: "muffler" };
  if (x < 0.15 && x > -0.5 && y > 0.25 && y < 0.42 && az > 0.06 && az < 0.13 && c.size.y < 0.25) return { region: "chain", mat: "chain" };
  if (x < -0.55 && y > 0.38 && y < 0.66 && az < 0.1 && c.size.y > 0.12) return { region: "rear_shock", mat: "spring" };
  // Tank and its side shrouds.
  if (x > -0.15 && x < 0.62 && y > 0.68 && !tube) return { region: "fuel_tank", mat: az > 0.09 ? "orange" : "gloss" };
  // Rear subframe tubes.
  if (x < -0.1 && y > 0.5) return { region: "subframe", mat: small ? "bolt" : "frame" };
  // Trellis frame: big structure or long thin tubes above the engine's lower half.
  if ((Math.max(c.size.x, c.size.y) > 0.35 && y > 0.42) || (tube && y > 0.45)) return { region: "frame", mat: "frame" };
  // Exhaust headers: long pipes low and forward.
  if (tube && y < 0.45 && x > -0.2) return { region: "exhaust_header", mat: "steel" };
  if (y > 0.5) return { region: "cylinder", mat: small ? "bolt" : "engine" };
  if (y > 0.08) return { region: "crankcase", mat: small ? "bolt" : "engine" };
  return { region: "frame", mat: small ? "bolt" : "satinBlack" };
}

/* ---------- materials ---------- */
const M = {
  tyre: { color: "#141518", metalness: 0, roughness: 0.92 },
  rim: { color: "#f26a10", metalness: 0.45, roughness: 0.32 },
  hub: { color: "#2a2d31", metalness: 0.6, roughness: 0.4 },
  disc: { color: "#b6bcc2", metalness: 1, roughness: 0.32 },
  caliper: { color: "#a9894a", metalness: 0.8, roughness: 0.35 },
  frame: { color: "#f26a10", metalness: 0.25, roughness: 0.32, clearcoat: 0.6 },
  orange: { color: "#f26a10", metalness: 0.1, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 },
  gloss: { color: "#15171a", metalness: 0.2, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06 },
  black: { color: "#17181b", metalness: 0.1, roughness: 0.55 },
  satinBlack: { color: "#1d1f23", metalness: 0.45, roughness: 0.45 },
  seat: { color: "#121315", metalness: 0, roughness: 0.88 },
  engine: { color: "#3b3f45", metalness: 0.65, roughness: 0.42 },
  bolt: { color: "#8c9298", metalness: 0.95, roughness: 0.3 },
  steel: { color: "#a7adb3", metalness: 1, roughness: 0.26 },
  muffler: { color: "#4e5359", metalness: 0.9, roughness: 0.35 },
  chain: { color: "#4b4f54", metalness: 0.9, roughness: 0.45 },
  forkTube: { color: "#d8a645", metalness: 0.95, roughness: 0.2 },
  spring: { color: "#f26a10", metalness: 0.4, roughness: 0.35 },
  lens: { color: "#e8eef4", metalness: 0.1, roughness: 0.08, emissive: "#cfe3ff", emissiveIntensity: 0.25 },
  lampRed: { color: "#c0211b", metalness: 0.1, roughness: 0.2, emissive: "#ff2a1a", emissiveIntensity: 0.35 },
};
const DEBUG_COLORS = ["#e6194b", "#3cb44b", "#ffe119", "#4363d8", "#f58231", "#911eb4", "#46f0f0", "#f032e6", "#bcf60c", "#fabebe", "#008080", "#e6beff", "#9a6324", "#fffac8", "#800000", "#aaffc3", "#808000", "#ffd8b1", "#000075", "#808080"];

/* ---------- 4. bucket triangles by (region, material) ---------- */
const buckets = new Map();
const regionCounts = {};
for (const c of list) {
  const r = region(c);
  regionCounts[r.region] = (regionCounts[r.region] ?? 0) + 1;
  const key = `${r.region}|${r.mat}`;
  let b = buckets.get(key);
  if (!b) buckets.set(key, (b = { ...r, tris: [] }));
  b.tris.push(...c.tris);
}
console.log("components", list.length, "regions", regionCounts);

const root = new THREE.Group();
root.name = "ktm_duke_supplied";
const groups = new Map();
let regionIndex = 0;
const regionColor = new Map();
for (const b of buckets.values()) {
  const arr = new Float32Array(b.tris.length * 9);
  let o = 0;
  for (const t of b.tris) for (let k = 0; k < 3; k++) {
    v.fromBufferAttribute(pos, idx[t + k]);
    arr[o++] = v.x; arr[o++] = v.y; arr[o++] = v.z;
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  g = toCreasedNormals(g, THREE.MathUtils.degToRad(38));
  g = mergeVertices(g, 1e-6); // re-index (vertices with the same position *and* normal)
  if (!regionColor.has(b.region)) regionColor.set(b.region, DEBUG_COLORS[regionIndex++ % DEBUG_COLORS.length]);
  const spec = DEBUG ? { color: regionColor.get(b.region), roughness: 0.6, metalness: 0 } : M[b.mat];
  const { emissive, ...rest } = spec;
  const mat = new THREE.MeshPhysicalMaterial({ ...rest, color: new THREE.Color(spec.color) });
  if (emissive) mat.emissive = new THREE.Color(emissive);
  mat.name = b.mat;
  let group = groups.get(b.region);
  if (!group) {
    group = new THREE.Group();
    group.name = b.region;
    groups.set(b.region, group);
    root.add(group);
  }
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = `${b.region}_${group.children.length + 1}`;
  group.add(mesh);
}

/* ---------- 5. export ---------- */
// GLTFExporter uses FileReader to read Blobs; Node has Blob but no FileReader.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then((b) => { this.result = b; this.onloadend?.(); this.onload?.({ target: this }); }); }
  readAsDataURL(blob) { blob.arrayBuffer().then((b) => { this.result = `data:${blob.type || "application/octet-stream"};base64,${Buffer.from(b).toString("base64")}`; this.onloadend?.(); this.onload?.({ target: this }); }); }
};
const glb = await new GLTFExporter().parseAsync(root, { binary: true });
writeFileSync(output, Buffer.from(glb));
if (DEBUG) console.log("legend", Object.fromEntries(regionColor));
console.log(`wrote ${output} ${(glb.byteLength / 1e6).toFixed(1)} MB, ${buckets.size} meshes`);
