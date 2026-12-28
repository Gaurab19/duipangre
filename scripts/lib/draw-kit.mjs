/**
 * Shared kit for pangre's drawn models (scripts/draw-*.mjs): geometry helpers built on
 * three.js primitives, a part store keyed by mesh-contract names, and a GLB writer.
 *
 * Axes follow the app: +x forward, +y up, +z the rider's right, metres, ground at y = 0.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Document, NodeIO } from "@gltf-transform/core";

export { THREE };
export const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
export const D2R = Math.PI / 180;
const UP = V(0, 1, 0);

/** part name -> material name -> geometries, checked against the material table. */
export function createPartStore(materials) {
  const parts = new Map();
  function add(part, mat, ...geoms) {
    if (!materials[mat]) throw new Error(`unknown material ${mat}`);
    if (!parts.has(part)) parts.set(part, new Map());
    const byMat = parts.get(part);
    if (!byMat.has(mat)) byMat.set(mat, []);
    byMat.get(mat).push(...geoms.flat());
  }
  return { parts, add };
}

export function alignY(g, dir) {
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
  return g;
}
export const at = (g, p) => g.translate(p.x, p.y, p.z);

/** Cylinder from a to b (radius r1 at a, r2 at b). */
export function cyl(a, b, r1, r2 = r1, seg = 24, open = false) {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r2, r1, d.length(), seg, 1, open);
  alignY(g, d);
  return at(g, a.clone().add(b).multiplyScalar(0.5));
}

/** Tube through points, optionally with round caps at the ends. */
export function tube(pts, r, { seg = 64, radial = 14, closed = false, caps = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts, closed, "centripetal");
  const g = [new THREE.TubeGeometry(curve, seg, r, radial, closed)];
  if (caps && !closed) for (const p of [pts[0], pts.at(-1)]) g.push(at(new THREE.SphereGeometry(r, radial, 8), p));
  return g;
}

/** Revolve a profile of [radius, height] pairs around `axis` through `origin`. */
export function lathe(profile, axis, origin, seg = 48) {
  const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), seg);
  alignY(g, axis);
  return at(g, origin);
}

/** Rounded box centred at p, rotated by Euler angles (radians). */
export function rbox(w, h, d, p, rot = [0, 0, 0], radius = 0.004, segs = 2) {
  const g = new RoundedBoxGeometry(w, h, d, segs, Math.min(radius, w / 2.01, h / 2.01, d / 2.01));
  g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]);
  return at(g, p);
}

export const sphere = (r, p, sx = 1, sy = 1, sz = 1, seg = 20) => at(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.6)).scale(sx, sy, sz), p);

/** Side-profile (x, y) shape extruded across z from z0 to z0 + depth. */
export function extrudeSide(points, z0, depth, bevel = 0.004, smooth = true) {
  const shape = new THREE.Shape();
  if (smooth) {
    shape.moveTo(points[0][0], points[0][1]);
    shape.splineThru([...points.slice(1), points[0]].map(([x, y]) => new THREE.Vector2(x, y)));
  } else {
    shape.moveTo(...points[0]);
    for (const p of points.slice(1)) shape.lineTo(...p);
    shape.closePath();
  }
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(depth - 2 * bevel, 0.0005),
    bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 24,
  });
  return g.translate(0, 0, z0 + bevel);
}

/**
 * Loft through closed rings of equal point count, with fan caps at both ends.
 * Gives smooth shells for the tank, seat, cowl and mudguards.
 */
export function loft(rings, { capStart = true, capEnd = true } = {}) {
  const m = rings[0].length;
  const pos = [];
  const idx = [];
  for (const ring of rings) for (const p of ring) pos.push(p.x, p.y, p.z);
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < m; j += 1) {
      const a = i * m + j, b = i * m + ((j + 1) % m), c = (i + 1) * m + j, d = (i + 1) * m + ((j + 1) % m);
      idx.push(a, c, b, b, c, d);
    }
  }
  const cap = (ring, base, flip) => {
    const c = ring.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(1 / m);
    const ci = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    for (let j = 0; j < m; j += 1) {
      const a = base + j, b = base + ((j + 1) % m);
      if (flip) idx.push(ci, b, a);
      else idx.push(ci, a, b);
    }
  };
  if (capStart) cap(rings[0], 0, false);
  if (capEnd) cap(rings.at(-1), (rings.length - 1) * m, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Superellipse point: exponent n > 2 gives squarer sections. */
export const se = (phi, n) => {
  const c = Math.cos(phi), s = Math.sin(phi);
  return [Math.sign(c) * Math.abs(c) ** (2 / n), Math.sign(s) * Math.abs(s) ** (2 / n)];
};

/** Smooth interpolation through a table of knots (Catmull-Rom on scalars). */
export function table(us, vs) {
  const curve = new THREE.SplineCurve(us.map((u, i) => new THREE.Vector2(u, vs[i])));
  const pts = curve.getPoints(400);
  return (u) => {
    let best = pts[0];
    for (const p of pts) if (Math.abs(p.x - u) < Math.abs(best.x - u)) best = p;
    return best.y;
  };
}

/** Gear outline in the x-y plane, extruded across z, centred on `c`. */
export function sprocket(c, teeth, rRoot, rTip, thick, holes = 0, holeR = 0, holeAt = 0) {
  const shape = new THREE.Shape();
  const n = teeth * 8;
  for (let i = 0; i <= n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const phase = (i % 8) / 8;
    const r = phase < 0.2 || phase > 0.8 ? rTip : phase < 0.3 || phase > 0.7 ? (rTip + rRoot) / 2 : rRoot;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let k = 0; k < holes; k += 1) {
    const a = (k / holes) * Math.PI * 2;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * holeAt, Math.sin(a) * holeAt, holeR, 0, Math.PI * 2, true);
    shape.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 16 });
  return g.translate(c.x, c.y, c.z - thick / 2);
}

/* ------------------------------------------------------------------ GLB writer */

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function hexToLinear(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => srgbToLinear(v / 255));
}

/**
 * Writes the parts as a GLB: one root node per part (named by the mesh-naming contract),
 * one primitive per material, plain PBR factors, no textures.
 */
export async function writeGlb({ parts, materials, out, sceneName }) {
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene(sceneName);
const mats = {};
for (const [name, m] of Object.entries(materials)) {
  const mat = doc.createMaterial(name)
    .setBaseColorFactor([...hexToLinear(m.color), m.alpha ?? 1])
    .setMetallicFactor(m.metal)
    .setRoughnessFactor(m.rough)
    .setDoubleSided(true);
  if (m.alpha !== undefined) mat.setAlphaMode("BLEND");
  if (m.emissive) mat.setEmissiveFactor(m.emissive);
  mats[name] = mat;
}

const clean = (g) => {
  let out = g.index ? g : (() => {
    const n = g.attributes.position.count;
    g.setIndex(Array.from({ length: n }, (_, i) => i));
    return g;
  })();
  for (const key of Object.keys(out.attributes)) if (key !== "position" && key !== "normal") out.deleteAttribute(key);
  if (!out.attributes.normal) out.computeVertexNormals();
  // Weld vertices that share position and normal (rounded boxes and extrusions arrive unwelded).
  return mergeVertices(out, 1e-5);
};

let triangles = 0;
const summary = [];
for (const [part, byMat] of parts) {
  const mesh = doc.createMesh(part);
  let partTris = 0;
  for (const [matName, geoms] of byMat) {
    const merged = mergeGeometries(geoms.map(clean), false);
    if (!merged) throw new Error(`could not merge ${part}/${matName}`);
    const pos = merged.attributes.position.array;
    const nor = merged.attributes.normal.array;
    const idx = merged.index.array;
    const count = merged.attributes.position.count;
    const prim = doc.createPrimitive()
      .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(new Float32Array(pos)).setBuffer(buffer))
      .setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(new Float32Array(nor)).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType("SCALAR").setArray(count < 65535 ? new Uint16Array(idx) : new Uint32Array(idx)).setBuffer(buffer))
      .setMaterial(mats[matName]);
    mesh.addPrimitive(prim);
    partTris += idx.length / 3;
  }
  triangles += partTris;
  summary.push(`${part} (${Math.round(partTris / 1000)}k)`);
  scene.addChild(doc.createNode(part).setMesh(mesh));
}
// Drop unused materials.
for (const m of doc.getRoot().listMaterials()) if (m.listParents().length <= 1) m.dispose();

mkdirSync(dirname(out), { recursive: true });
const glb = await new NodeIO().writeBinary(doc);
writeFileSync(out, glb);
console.log(`${out}: ${parts.size} parts, ${Math.round(triangles / 1000)}k triangles, ${(glb.byteLength / 1e6).toFixed(2)} MB`);
console.log(summary.join(", "));
}
