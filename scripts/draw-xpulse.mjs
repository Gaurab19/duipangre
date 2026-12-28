#!/usr/bin/env node
/**
 * Draws pangre's likeness of the Hero Xpulse 200 4V (Standard) and writes it as a GLB
 * whose nodes follow the mesh-naming contract (src/features/explorer/meshMap.ts).
 *
 *   node scripts/draw-xpulse.mjs [out.glb]      (default public/models/pangre/xpulse-200-4v.glb)
 *
 * Dimensions are Hero's published figures for the Standard (FI BS6) trim:
 *   length 2,222 mm · height 1,320 mm · wheelbase 1,410 mm · seat 825 mm
 *   ground clearance 220 mm · tyres 90/90-21 front, 120/80-18 rear (spoked)
 *   276 mm front and 220 mm rear petal discs, single-channel ABS (front)
 *   37 mm gaitered forks, linkage monoshock, oil-cooled 199.6 cc 4-valve single
 * Proportions were matched against Hero's side-on studio image of the "Black Sports Red"
 * colour (scaled by the 1,410 mm wheelbase): black tank top over a large red shroud that
 * runs back under the seat, a seat stepping up to the pillion, black tail and long rear
 * fender, angular silver muffler fed by a bronze header under the engine, silver swingarm,
 * sump guard and fork lowers, red beak fender, tall windscreen, black knuckle guards,
 * toothed brake pedal, saree guard. No logos or badges are drawn.
 *
 * The rake (27°), cylinder cant and every curve are pangre's estimates from photos,
 * not Hero CAD data, so this is a likeness, not an engineering model.
 */
import { THREE, V, D2R, createPartStore, at, cyl, tube, lathe, rbox, extrudeSide, loft, se, table, sprocket, writeGlb } from "./lib/draw-kit.mjs";

const OUT = process.argv[2] ?? "public/models/pangre/xpulse-200-4v.glb";

/* ------------------------------------------------------------------ materials ("Sports Red") */

const MATERIALS = {
  paint: { color: "#d8141c", metal: 0.25, rough: 0.3 },
  black_paint: { color: "#0f0f10", metal: 0.35, rough: 0.22 },
  bronze: { color: "#a8763e", metal: 1, rough: 0.3 },
  white: { color: "#eceeee", metal: 0.05, rough: 0.35 },
  frame: { color: "#141415", metal: 0.25, rough: 0.4 },
  plastic: { color: "#1b1b1c", metal: 0, rough: 0.6 },
  rubber: { color: "#151515", metal: 0, rough: 0.88 },
  tyre: { color: "#19191a", metal: 0, rough: 0.85 },
  chrome: { color: "#f0f0f0", metal: 1, rough: 0.07 },
  alloy: { color: "#b7babe", metal: 1, rough: 0.32 },
  engine: { color: "#2a2b2e", metal: 0.6, rough: 0.46 },
  fin: { color: "#3b3e42", metal: 0.8, rough: 0.35 },
  steel: { color: "#a4a7ab", metal: 1, rough: 0.25 },
  rim: { color: "#1a1a1c", metal: 0.6, rough: 0.3 },
  seat: { color: "#4a4e53", metal: 0, rough: 0.7 },
  chain: { color: "#3d3d40", metal: 1, rough: 0.42 },
  glass: { color: "#e4ecf0", metal: 0, rough: 0.02, alpha: 0.32 },
  smoked: { color: "#59626b", metal: 0, rough: 0.04, alpha: 0.5 },
  led: { color: "#ffffff", metal: 0, rough: 0.2, emissive: [1, 0.98, 0.95] },
  red_lens: { color: "#b0000d", metal: 0, rough: 0.12, emissive: [0.3, 0, 0.01] },
  amber_lens: { color: "#ff8c00", metal: 0, rough: 0.14, emissive: [0.14, 0.06, 0] },
  screen: { color: "#0c1622", metal: 0, rough: 0.1, emissive: [0.03, 0.09, 0.16] },
  spring: { color: "#c0141d", metal: 0.4, rough: 0.3 },
  plate: { color: "#b5121b", metal: 0, rough: 0.45 },
  plate_text: { color: "#f4f4f2", metal: 0, rough: 0.5 },
};
const { parts, add } = createPartStore(MATERIALS);

/* ------------------------------------------------------------------ local helpers */

/** Open surface from a (u, v) -> point function on an nu x nv grid. */
function sheet(nu, nv, f) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j += 1) for (let i = 0; i <= nu; i += 1) { const p = f(i / nu, j / nv); pos.push(p.x, p.y, p.z); }
  for (let j = 0; j < nv; j += 1) for (let i = 0; i < nu; i += 1) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Mudguard-style U channel along a path in the x-y plane, opening downward.
 * `halfW(t)` gives the half width along the path (t = 0..1).
 */
function channel(path, halfW, depth, steps = 32) {
  const curve = new THREE.CatmullRomCurve3(path, false, "centripetal");
  const rings = [];
  const M = 28;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const c = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const n = V(-tan.y, tan.x, 0).normalize();
    if (n.y < 0) n.negate();
    const ring = [];
    for (let j = 0; j < M; j += 1) {
      const outer = j < M / 2;
      const al = (outer ? (j / (M / 2 - 1)) * 2 - 1 : 1 - ((j - M / 2) / (M / 2 - 1)) * 2) * 1.75;
      const z = (halfW(t) * Math.sin(al)) / Math.sin(1.75);
      const dr = depth * (Math.cos(al) - 1) * 0.8 - (outer ? 0 : 0.003);
      ring.push(c.clone().addScaledVector(n, dr).setZ(z * (outer ? 1 : 0.96)));
    }
    rings.push(ring);
  }
  return loft(rings);
}

/** Thin vertical ribbon along a path (knuckle-guard deflectors). */
function ribbon(path, h, t = 0.003, steps = 24) {
  const curve = new THREE.CatmullRomCurve3(path, false, "centripetal");
  const rings = [];
  for (let i = 0; i <= steps; i += 1) {
    const p = curve.getPoint(i / steps);
    const tan = curve.getTangent(i / steps);
    const n = V(tan.z, 0, -tan.x).normalize().multiplyScalar(t / 2);
    const up = V(0, h / 2, 0);
    rings.push([p.clone().add(up).add(n), p.clone().add(up).sub(n), p.clone().sub(up).sub(n), p.clone().sub(up).add(n)]);
  }
  return loft(rings);
}

/** Petal (wave) disc in the x-y plane at centre c. */
function petalDisc(c, rOut, rIn, petals, thick, slots) {
  const shape = new THREE.Shape();
  const n = petals * 16;
  for (let i = 0; i <= n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const r = rOut - 0.007 * (0.5 - 0.5 * Math.cos(a * petals));
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  for (let k = 0; k < slots; k += 1) {
    const a = (k / slots) * Math.PI * 2;
    const r = (rOut + rIn * 1.6) / 2.6 + 0.012;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * r, Math.sin(a) * r, 0.006, 0, Math.PI * 2, true);
    shape.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 24 });
  return g.translate(c.x, c.y, c.z - thick / 2);
}

/* ------------------------------------------------------------------ key points */

const FA = V(0.705, 0.348, 0); //  90/90-21: rim 266.7 mm radius + 81 mm sidewall
const RA = V(-0.705, 0.325, 0); // 120/80-18: rim 228.6 mm radius + 96 mm sidewall
const RAKE = 27 * D2R;
const FU = V(-Math.sin(RAKE), Math.cos(RAKE), 0);
const BACK = V(-Math.cos(RAKE), -Math.sin(RAKE), 0);
const forkAt = (t, z = 0) => FA.clone().addScaledVector(FU, t).setZ(z);
const stemAt = (t) => forkAt(t).addScaledVector(BACK, 0.03);
const LEG_Z = 0.085;

const CRANK = V(0.06, 0.37, 0);
const TILT = 8 * D2R;
const CYL = V(Math.sin(TILT), Math.cos(TILT), 0);
const CYL_FWD = V(Math.cos(TILT), -Math.sin(TILT), 0);
const onCyl = (t) => CRANK.clone().addScaledVector(CYL, t);
const E = (x, y) => [CRANK.x + x, CRANK.y + y]; // engine-relative 2D point

const PIVOT = V(-0.12, 0.385, 0);
const CHAIN_Z = -0.09;
const FRONT_SPROCKET = V(-0.06, 0.345, CHAIN_Z);

/* ------------------------------------------------------------------ spoked wheels */

function spokedWheel(part, centre, { R, width, rimR, rimW, hubR, hubW, blocks }) {
  const put = (mat, g) => add(part, mat, g.translate(centre.x, centre.y, centre.z));

  // Dual-purpose tyre: staggered tread blocks cut into a superellipse section.
  const sh = R - rimR, rc = rimR + sh * 0.5, A = R - rc, B = width / 2;
  const prof = [[rimR + 0.004, -rimW / 2 + 0.004]];
  for (let i = 0; i <= 48; i += 1) {
    const [c, s] = se(-2.25 + (4.5 * i) / 48, 2.2);
    prof.push([rc + A * c, B * s]);
  }
  prof.push([rimR + 0.004, rimW / 2 - 0.004]);
  const tyre = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), 360);
  const p = tyre.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < R - 0.04) continue;
    const across = y / B;
    const u = ((Math.atan2(z, x) / (Math.PI * 2)) * blocks + 2) % 1;
    const centreRow = Math.abs(across) < 0.28 && u < 0.5;
    const shoulder = Math.abs(across) > 0.4 && Math.abs(across) < 0.93 && ((u + 0.5) % 1) < 0.46;
    if (!centreRow && !shoulder) {
      const k = (r - 0.0075) / r;
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
  }
  tyre.computeVertexNormals();
  put("tyre", tyre.rotateX(Math.PI / 2));

  // Black aluminium rim with flanges.
  const rw = rimW / 2;
  const rim = [[rimR + 0.012, -rw], [rimR + 0.013, -rw + 0.004], [rimR + 0.002, -rw + 0.007], [rimR, -0.01], [rimR - 0.01, -0.006], [rimR - 0.01, 0.006], [rimR, 0.01], [rimR + 0.002, rw - 0.007], [rimR + 0.013, rw - 0.004], [rimR + 0.012, rw], [rimR - 0.01, rw - 0.004], [rimR - 0.018, 0], [rimR - 0.01, -rw + 0.004], [rimR + 0.012, -rw]];
  put("rim", new THREE.LatheGeometry(rim.map(([r, h]) => new THREE.Vector2(r, h)), 128).rotateX(Math.PI / 2));

  // Hub with two spoke flanges.
  const hw = hubW / 2;
  const hub = [[0.012, -hw - 0.01], [0.03, -hw - 0.01], [hubR + 0.016, -hw * 0.8], [hubR + 0.016, -hw * 0.68], [hubR, -hw * 0.6], [hubR - 0.004, 0], [hubR, hw * 0.6], [hubR + 0.016, hw * 0.68], [hubR + 0.016, hw * 0.8], [0.03, hw + 0.01], [0.012, hw + 0.01]];
  put("engine", new THREE.LatheGeometry(hub.map(([r, h]) => new THREE.Vector2(r, h)), 48).rotateX(Math.PI / 2));

  // 36 tangent-laced spokes with nipples.
  for (let i = 0; i < 36; i += 1) {
    const side = i % 2 ? 1 : -1;
    const lead = (i >> 1) % 2 ? 1 : -1;
    const a = (i / 36) * Math.PI * 2;
    const ar = a + lead * 0.42;
    const h = V(Math.cos(a) * (hubR + 0.012), Math.sin(a) * (hubR + 0.012), side * hw * 0.74);
    const r = V(Math.cos(ar) * (rimR - 0.012), Math.sin(ar) * (rimR - 0.012), side * 0.005);
    put("steel", cyl(h, r, 0.0019, 0.0019, 6));
    put("chrome", cyl(r, r.clone().multiplyScalar(1 - 0.014 / rimR), 0.0032, 0.0032, 6));
  }

  // Axle and nuts.
  put("steel", cyl(V(0, 0, -hw - 0.05), V(0, 0, hw + 0.05), 0.008, 0.008, 16));
  for (const s of [-1, 1]) put("chrome", new THREE.CylinderGeometry(0.013, 0.013, 0.011, 6).rotateX(Math.PI / 2).translate(0, 0, s * (hw + 0.045)));
}

spokedWheel("front_wheel", FA, { R: 0.348, width: 0.09, rimR: 0.2667, rimW: 0.047, hubR: 0.034, hubW: 0.12, blocks: 52 });
spokedWheel("rear_wheel", RA, { R: 0.325, width: 0.12, rimR: 0.2286, rimW: 0.055, hubR: 0.042, hubW: 0.14, blocks: 46 });

/* ------------------------------------------------------------------ brakes and ABS */
{
  // Front: 276 mm petal disc on the left, twin-piston caliper behind the leg.
  const z = -0.06;
  add("front_brake", "steel", petalDisc(FA.clone().setZ(z), 0.138, 0.038, 12, 0.0045, 18));
  add("front_brake", "engine", lathe([[0.03, 0], [0.05, 0], [0.05, 0.012], [0.03, 0.016]], V(0, 0, 1), FA.clone().setZ(z - 0.008), 32));
  const ca = 152 * D2R;
  const cp = V(FA.x + Math.cos(ca) * 0.12, FA.y + Math.sin(ca) * 0.12, z);
  add("front_brake", "engine", rbox(0.036, 0.09, 0.052, cp, [0, 0, ca], 0.009, 3));
  add("front_brake", "engine", rbox(0.032, 0.055, 0.024, cp.clone().add(V(0.022, 0.052, -0.012)), [0, 0, -0.45], 0.006));
  add("front_brake", "rubber", tube([cp.clone().add(V(-0.004, 0.045, -0.014)), forkAt(0.22, -LEG_Z - 0.035).add(V(-0.03, 0, 0)), forkAt(0.5, -LEG_Z - 0.03).add(V(-0.025, 0, 0)), forkAt(0.7, -0.06).add(V(0.07, 0, 0)), V(0.37, 1.13, 0.08), V(0.29, 1.15, 0.205)], 0.0042, { seg: 140 }));

  // ABS tone ring and wheel-speed sensor on the right of the front hub (single channel).
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 0.066, 0, Math.PI * 2, false);
  const inner = new THREE.Path();
  inner.absarc(0, 0, 0.05, 0, Math.PI * 2, true);
  ring.holes.push(inner);
  for (let k = 0; k < 40; k += 1) {
    const a = (k / 40) * Math.PI * 2;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * 0.059, Math.sin(a) * 0.059, 0.0028, 0, Math.PI * 2, true);
    ring.holes.push(h);
  }
  add("abs_ring", "steel", new THREE.ExtrudeGeometry(ring, { depth: 0.003, bevelEnabled: false, curveSegments: 48 }).translate(FA.x, FA.y, 0.058));
  const sensor = V(FA.x - 0.035, FA.y + 0.05, 0.068);
  add("abs_ring", "plastic", rbox(0.03, 0.022, 0.018, sensor, [0, 0, 0.6], 0.005));
  add("abs_ring", "rubber", tube([sensor.clone().add(V(-0.01, 0.012, 0.006)), forkAt(0.3, LEG_Z + 0.035).add(V(-0.03, 0, 0)), forkAt(0.62, LEG_Z + 0.03).add(V(-0.02, 0, 0)), V(0.33, 0.88, 0.06)], 0.0028, { seg: 80 }));

  // Rear: 220 mm petal disc on the right, caliper hanging below the swingarm.
  const rz = 0.068;
  add("rear_brake", "steel", petalDisc(RA.clone().setZ(rz), 0.11, 0.034, 10, 0.0045, 12));
  const ra = -38 * D2R;
  const rp = V(RA.x + Math.cos(ra) * 0.096, RA.y + Math.sin(ra) * 0.096, rz);
  add("rear_brake", "engine", rbox(0.032, 0.07, 0.046, rp, [0, 0, ra + Math.PI / 2], 0.008, 3));
  add("rear_brake", "engine", rbox(0.16, 0.03, 0.01, RA.clone().add(V(0.07, -0.035, rz + 0.026)), [0, 0, -0.32], 0.006));
  // Rear master cylinder behind the right footpeg, pushed by the pedal.
  const mc = V(-0.12, 0.33, 0.11);
  add("rear_brake", "alloy", cyl(mc, mc.clone().add(V(0.0, -0.065, 0)), 0.01, 0.01, 16));
  add("rear_brake", "plastic", rbox(0.025, 0.035, 0.02, V(-0.17, 0.47, 0.105), [0, 0, 0], 0.005));
  add("rear_brake", "rubber", tube([V(-0.17, 0.45, 0.105), V(-0.14, 0.38, 0.11), mc.clone().add(V(0, 0.005, 0))], 0.0032));
  add("rear_brake", "rubber", tube([mc.clone().add(V(-0.01, -0.06, 0)), V(-0.25, 0.3, 0.12), V(-0.45, 0.3, 0.11), rp.clone().add(V(0.01, -0.03, 0.02))], 0.0038, { seg: 80 }));
}

/* ------------------------------------------------------------------ front fork & steering head */
{
  for (const s of [-1, 1]) {
    const z = s * LEG_Z;
    add("front_fork", "alloy", lathe([[0, -0.055], [0.022, -0.055], [0.029, -0.035], [0.029, 0.27], [0.027, 0.3], [0, 0.3]], FU, forkAt(0, z), 40));
    add("front_fork", "alloy", cyl(forkAt(-0.012, z - s * 0.022), forkAt(-0.012, z + s * 0.012), 0.026, 0.026, 24));
    const gaiter = [];
    for (let i = 0; i <= 26; i += 1) gaiter.push([0.024 + (i % 2) * 0.004, 0.3 + i * 0.0115]);
    gaiter.push([0.02, 0.605], [0, 0.605]);
    add("front_fork", "rubber", lathe([[0, 0.3], ...gaiter], FU, FA.clone().setZ(z), 32));
    add("front_fork", "chrome", cyl(forkAt(0.6, z), forkAt(0.8, z), 0.0185, 0.0185, 32));
    add("front_fork", "alloy", cyl(forkAt(0.8, z), forkAt(0.815, z), 0.019, 0.015, 6));
  }
  const rot = [0, 0, RAKE];
  add("front_fork", "engine", rbox(0.09, 0.034, 0.23, forkAt(0.64).addScaledVector(BACK, 0.016), rot, 0.012, 3));
  add("front_fork", "alloy", rbox(0.085, 0.024, 0.23, forkAt(0.79).addScaledVector(BACK, 0.016), rot, 0.01, 3));
  add("front_fork", "chrome", cyl(stemAt(0.8), stemAt(0.82), 0.017, 0.017, 6));
  add("steering_head", "frame", cyl(stemAt(0.655), stemAt(0.775), 0.029, 0.029, 32));
  for (const t of [0.652, 0.778]) add("steering_head", "steel", cyl(stemAt(t - 0.004), stemAt(t + 0.004), 0.032, 0.032, 32));
}

/* ------------------------------------------------------------------ cockpit: bar, guards, levers, mirrors */
{
  const BAR = [V(0.215, 1.18, -0.425), V(0.235, 1.172, -0.32), V(0.3, 1.135, -0.15), V(0.318, 1.128, 0), V(0.3, 1.135, 0.15), V(0.235, 1.172, 0.32), V(0.215, 1.18, 0.425)];
  add("handlebar", "frame", tube(BAR, 0.0125, { seg: 120, radial: 18 }));
  const top = forkAt(0.805);
  for (const s of [-1, 1]) {
    add("handlebar", "engine", cyl(top.clone().add(V(-0.01, 0, s * 0.04)), V(0.318, 1.128, s * 0.04), 0.014, 0.014, 16));
    add("handlebar", "engine", rbox(0.036, 0.03, 0.03, V(0.318, 1.132, s * 0.04), [0, 0, 0], 0.006));
    add("handlebar", "rubber", lathe([[0.012, 0], [0.02, 0], [0.02, 0.006], [0.017, 0.012], [0.018, 0.06], [0.017, 0.11], [0.018, 0.12], [0.012, 0.122]], V(-0.13, 0.05, s), V(0.24, 1.17, s * 0.3), 32));
    add("handlebar", "plastic", rbox(0.054, 0.046, 0.04, V(0.25, 1.165, s * 0.272), [0, s * 0.45, -0.2], 0.012, 3));
    // Closed-loop knuckle guard with a deflector.
    const loop = [V(0.31, 1.135, s * 0.17), V(0.36, 1.14, s * 0.25), V(0.35, 1.155, s * 0.35), V(0.28, 1.175, s * 0.432), V(0.218, 1.182, s * 0.437)];
    add("handlebar", "frame", tube(loop, 0.0075, { seg: 48 }));
    add("handlebar", "plastic", ribbon([V(0.355, 1.155, s * 0.25), V(0.352, 1.168, s * 0.35), V(0.285, 1.19, s * 0.428)], 0.08, 0.005));
  }
  for (const s of [-1, 1]) {
    const pivot = V(0.275, 1.155, s * 0.235);
    add("levers", "alloy", rbox(0.034, 0.026, 0.026, pivot, [0, 0, 0], 0.006));
    add("levers", "alloy", tube([pivot.clone().add(V(0.012, -0.004, s * 0.01)), V(0.3, 1.152, s * 0.29), V(0.285, 1.15, s * 0.35), V(0.262, 1.148, s * 0.39)], 0.0055, { seg: 32 }));
  }
  add("levers", "rubber", tube([V(0.28, 1.17, -0.23), V(0.4, 1.12, -0.21), V(0.46, 1.0, -0.15), V(0.4, 0.82, -0.12), V(0.3, 0.62, -0.11), V(0.16, 0.5, -0.115)], 0.0035, { seg: 120 }));
  add("brake_master", "engine", cyl(V(0.282, 1.155, 0.175), V(0.282, 1.155, 0.235), 0.012, 0.012, 20));
  add("brake_master", "plastic", rbox(0.04, 0.028, 0.044, V(0.28, 1.185, 0.205), [0, 0, 0.15], 0.006));
  add("brake_master", "glass", rbox(0.004, 0.012, 0.022, V(0.259, 1.183, 0.205), [0, 0, 0], 0.0015));
  for (const s of [-1, 1]) {
    // Angular rally-style mirrors on tall stalks.
    add("mirrors", "frame", tube([V(0.28, 1.175, s * 0.215), V(0.272, 1.24, s * 0.225), V(0.255, 1.29, s * 0.255), V(0.245, 1.305, s * 0.27)], 0.0055, { seg: 32 }));
    add("mirrors", "plastic", rbox(0.03, 0.065, 0.11, V(0.242, 1.318, s * 0.31), [s * 0.12, 0, 0], 0.016, 3));
    add("mirrors", "chrome", rbox(0.004, 0.056, 0.1, V(0.226, 1.318, s * 0.31), [s * 0.12, 0, 0], 0.012, 3));
  }
  add("throttle_body", "rubber", tube([V(0.255, 1.16, 0.3), V(0.35, 1.1, 0.2), V(0.43, 0.98, 0.12), V(0.25, 0.86, 0.075), V(0.05, 0.76, 0.05), V(-0.02, 0.72, 0.03)], 0.003, { seg: 120 }));
}

/* ------------------------------------------------------------------ headlamp, windscreen, cluster, beak fender */
{
  const HC = V(0.495, 0.975, 0);
  const X = V(1, 0, 0);
  // Mask around the lamp: front outline (z, y) with a round opening, extruded along x.
  const mask = new THREE.Shape();
  mask.moveTo(-0.07, 0.908);
  mask.splineThru([[0.07, 0.908], [0.135, 0.97], [0.15, 1.05], [0.12, 1.115], [0, 1.128], [-0.12, 1.115], [-0.15, 1.05], [-0.135, 0.97], [-0.07, 0.908]].map(([a, b]) => new THREE.Vector2(a, b)));
  const opening = new THREE.Path();
  opening.absarc(0, HC.y, 0.08, 0, Math.PI * 2, true);
  mask.holes.push(opening);
  const maskG = new THREE.ExtrudeGeometry(mask, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 3, curveSegments: 40 });
  maskG.rotateY(Math.PI / 2).translate(HC.x + 0.008, 0, 0);
  add("headlamp", "plastic", maskG);
  // Side wings that wrap back toward the forks.
  for (const s of [-1, 1]) add("headlamp", "plastic", sheet(10, 6, (u, v) => V(HC.x + 0.012 - u * 0.11, 0.93 + v * 0.17 - u * 0.02, s * (0.135 + 0.01 * Math.sin(v * Math.PI) - u * 0.02 + (v - 0.5) * 0.02))));
  add("headlamp", "plastic", lathe([[0, -0.085], [0.05, -0.08], [0.074, -0.05], [0.083, -0.01], [0.084, 0.006]], X, HC, 56));
  add("headlamp", "chrome", lathe([[0.08, -0.002], [0.066, -0.022], [0.04, -0.038], [0, -0.044]], X, HC, 56));
  add("headlamp", "led", new THREE.TorusGeometry(0.068, 0.0045, 8, 64).rotateY(Math.PI / 2).translate(HC.x - 0.004, HC.y, 0));
  add("headlamp", "led", lathe([[0, 0], [0.028, 0], [0.03, -0.014], [0, -0.016]], X, HC.clone().add(V(-0.01, 0.01, 0)), 32));
  add("headlamp", "plastic", rbox(0.004, 0.012, 0.11, HC.clone().add(V(-0.016, -0.03, 0)), [0, 0, 0], 0.002, 1));
  add("headlamp", "glass", lathe([[0.082, 0], [0.066, 0.01], [0.035, 0.017], [0, 0.019]], X, HC.clone().add(V(0.004, 0, 0)), 56));
  for (const s of [-1, 1]) add("headlamp", "frame", tube([HC.clone().add(V(-0.04, -0.02, s * 0.08)), forkAt(0.7, s * (LEG_Z - 0.008)).add(V(0, -0.02, 0))], 0.0075), tube([HC.clone().add(V(-0.03, 0.08, s * 0.07)), forkAt(0.77, s * (LEG_Z - 0.008))], 0.0065));

  // Rally-style windscreen, wrapping back at the edges.
  add("headlamp", "smoked", sheet(16, 12, (u, v) => {
    const w = u * 2 - 1;
    const hw = 0.15 - v * 0.04 - v * v * 0.02;
    return V(0.53 - v * 0.17 - 0.035 * w * w, 1.075 + v * 0.255, w * hw);
  }));
  for (const s of [-1, 1]) add("headlamp", "frame", tube([V(0.505, 1.1, s * 0.12), V(0.44, 1.12, s * 0.08), V(0.41, 1.1, s * 0.05)], 0.004));

  // Digital cluster behind the screen.
  const c = V(0.41, 1.14, 0);
  const rot = [0, 0, -42 * D2R];
  const face = V(-Math.cos(-42 * D2R), -Math.sin(-42 * D2R), 0);
  add("instrument_cluster", "plastic", rbox(0.04, 0.095, 0.15, c, rot, 0.012, 3));
  add("instrument_cluster", "screen", rbox(0.004, 0.068, 0.12, c.clone().addScaledVector(face, 0.021), rot, 0.0015, 1));
  add("instrument_cluster", "led", rbox(0.004, 0.006, 0.01, c.clone().addScaledVector(face, 0.022).add(V(0.025, 0.03, 0.058)), rot, 0.001, 1));
  add("instrument_cluster", "plastic", tube([c.clone().add(V(0.01, -0.04, 0)), forkAt(0.8).add(V(0.03, 0.01, 0))], 0.008));

  // Front indicators on short stalks from the mask.
  for (const s of [-1, 1]) {
    const tip = V(0.47, 0.955, s * 0.19);
    add("indicators", "rubber", tube([V(0.49, 0.955, s * 0.14), tip], 0.006));
    add("indicators", "plastic", lathe([[0, -0.028], [0.011, -0.024], [0.015, -0.006], [0.016, 0]], X, tip, 24));
    add("indicators", "amber_lens", lathe([[0.016, 0], [0.012, 0.01], [0, 0.013]], X, tip, 24));
  }

  // Horn under the lower clamp, left.
  const horn = V(0.44, 0.83, -0.035);
  add("horn", "plastic", lathe([[0, 0], [0.033, 0], [0.035, 0.008], [0.033, 0.02], [0, 0.022]], X, horn, 40));
  add("horn", "frame", tube([horn.clone().add(V(0, 0.02, 0)), forkAt(0.63).add(V(0.02, -0.01, -0.03))], 0.004));

  // Beak-style high front fender, carried on the lower triple clamp.
  add("mudguards", "paint", channel([V(0.4, 0.865, 0), V(0.53, 0.885, 0), V(0.68, 0.872, 0), V(0.8, 0.83, 0), V(0.9, 0.752, 0)], (t) => 0.074 - t * 0.03, 0.03));
  add("mudguards", "frame", rbox(0.07, 0.01, 0.09, V(0.43, 0.875, 0), [0, 0, RAKE * 0.3], 0.003));
}

/* ------------------------------------------------------------------ frame, guard and subframe */
{
  const R1 = 0.02, R2 = 0.015;
  const px = PIVOT.x;
  add("frame", "frame", tube([stemAt(0.745), V(0.24, 0.925, 0), V(0.1, 0.875, 0), V(0.02, 0.85, 0)], R1 + 0.003, { seg: 40 }));
  for (const s of [-1, 1]) add("frame", "frame", tube([V(0.04, 0.855, 0), V(-0.04, 0.82, s * 0.07), V(px + 0.01, 0.7, s * 0.088), V(px, 0.5, s * 0.092)], R1, { seg: 40 }));
  add("frame", "frame", tube([stemAt(0.665), V(0.37, 0.76, 0), V(0.34, 0.56, 0)], R1, { seg: 32 }));
  for (const s of [-1, 1]) {
    add("frame", "frame", tube([V(0.345, 0.58, 0), V(0.325, 0.48, s * 0.05), V(0.3, 0.32, s * 0.065), V(0.21, 0.258, s * 0.07), V(0.0, 0.252, s * 0.075), V(px + 0.03, 0.275, s * 0.085), V(px, 0.32, s * 0.092)], R2, { seg: 64 }));
    const plate = [[0.045, 0.165], [0.05, 0.075], [0.04, -0.045], [-0.005, -0.095], [-0.05, -0.045], [-0.05, 0.115], [-0.025, 0.195]].map(([x, y]) => [px + x, PIVOT.y + y]);
    add("frame", "frame", extrudeSide(plate, s > 0 ? 0.084 : -0.102, 0.018, 0.003));
    add("frame", "chrome", cyl(PIVOT.clone().setZ(s * 0.102), PIVOT.clone().setZ(s * 0.112), 0.014, 0.014, 6));
    add("frame", "frame", rbox(0.06, 0.05, 0.006, V(0.3, 0.45, s * 0.058), [0, 0, 0.3], 0.003));
    add("frame", "frame", rbox(0.05, 0.08, 0.006, V(0.14, 0.75, s * 0.05), [0, 0, -0.2], 0.003));
  }
  // Aluminium sump guard under the engine.
  add("frame", "alloy", extrudeSide([[0.33, 0.33], [0.29, 0.245], [0.18, 0.215], [-0.07, 0.218], [-0.11, 0.24], [-0.1, 0.252], [0.17, 0.235], [0.28, 0.265], [0.31, 0.34]], -0.09, 0.18, 0.006));

  for (const s of [-1, 1]) {
    // Seat rails rise toward the tail, like the real bike's stepped-up rear.
    add("subframe", "frame", tube([V(-0.04, 0.815, s * 0.07), V(-0.4, 0.83, s * 0.075), V(-0.7, 0.87, s * 0.07), V(-0.93, 0.9, s * 0.06)], R2, { seg: 48 }));
    add("subframe", "frame", tube([V(px, 0.53, s * 0.092), V(-0.4, 0.7, s * 0.088), V(-0.66, 0.86, s * 0.075)], R2, { seg: 40 }));
    add("subframe", "frame", tube([V(-0.66, 0.9, s * 0.075), V(-0.7, 0.935, s * 0.12), V(-0.86, 0.95, s * 0.125), V(-0.93, 0.94, s * 0.085)], 0.011, { seg: 48 }));
  }
  for (const [x, y] of [[-0.09, 0.68], [-0.45, 0.835], [-0.9, 0.9]]) add("subframe", "frame", cyl(V(x, y, -0.085), V(x, y, 0.085), 0.011));
  // Luggage plate with slots and bungee hooks.
  const plate = new THREE.Shape();
  plate.moveTo(-0.7, -0.1); plate.lineTo(-0.94, -0.09); plate.quadraticCurveTo(-0.97, -0.09, -0.97, -0.06);
  plate.lineTo(-0.97, 0.06); plate.quadraticCurveTo(-0.97, 0.09, -0.94, 0.09); plate.lineTo(-0.7, 0.1); plate.closePath();
  for (const [x0, z0] of [[-0.75, -0.04], [-0.75, 0.04], [-0.86, -0.04], [-0.86, 0.04]]) {
    const h = new THREE.Path();
    h.moveTo(x0, z0 - 0.01); h.lineTo(x0 - 0.07, z0 - 0.01); h.lineTo(x0 - 0.07, z0 + 0.01); h.lineTo(x0, z0 + 0.01); h.closePath();
    plate.holes.push(h);
  }
  add("subframe", "engine", new THREE.ExtrudeGeometry(plate, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1 }).rotateX(Math.PI / 2).translate(0, 0.962, 0));
  for (const x of [-0.73, -0.94]) for (const s of [-1, 1]) add("subframe", "alloy", tube([V(x, 0.96, s * 0.1), V(x, 0.952, s * 0.112), V(x, 0.94, s * 0.108)], 0.0035, { seg: 12 }));
  for (const x of [-0.72, -0.95]) add("subframe", "frame", cyl(V(x, 0.905, 0), V(x, 0.958, 0), 0.008, 0.008, 10));
  // Saree guard, left of the rear wheel.
  const sg = [V(-0.38, 0.6, -0.15), V(-0.52, 0.57, -0.18), V(-0.7, 0.57, -0.185), V(-0.88, 0.62, -0.18), V(-0.94, 0.72, -0.165), V(-0.88, 0.85, -0.14), V(-0.74, 0.875, -0.1)];
  add("subframe", "frame", tube(sg, 0.0085, { seg: 96 }));
  for (const x of [-0.56, -0.68, -0.8]) add("subframe", "frame", tube([V(x, 0.572, -0.183), V(x + 0.01, 0.86 + (x + 0.56) * -0.05, -0.16 + (x + 0.56) * 0.2)], 0.0055));
}

/* ------------------------------------------------------------------ swingarm & linkage monoshock */
{
  for (const s of [-1, 1]) {
    const z = s * 0.105;
    const a = PIVOT.clone().setZ(z);
    const b = RA.clone().add(V(0.03, 0, 0)).setZ(z);
    const d = b.clone().sub(a);
    const ang = Math.atan2(d.y, d.x);
    add("swingarm", "alloy", rbox(d.length(), 0.058, 0.036, a.clone().add(b).multiplyScalar(0.5), [0, 0, ang], 0.012, 3));
    add("swingarm", "alloy", rbox(0.05, 0.042, 0.04, RA.clone().setZ(z), [0, 0, ang], 0.006));
    add("swingarm", "chrome", cyl(RA.clone().add(V(-0.028, 0, z)), RA.clone().add(V(-0.042, 0, z)), 0.004, 0.004, 6));
  }
  add("swingarm", "frame", cyl(PIVOT.clone().setZ(-0.12), PIVOT.clone().setZ(0.12), 0.021, 0.021, 24));
  add("swingarm", "alloy", rbox(0.05, 0.04, 0.21, V(-0.22, 0.37, 0), [0, 0, -0.14], 0.012));
  add("swingarm", "plastic", rbox(0.2, 0.012, 0.012, V(-0.23, 0.392, -0.105), [0, 0, -0.14], 0.004));

  // Monoshock: top on the frame cross-member, bottom on a rocker linked to the swingarm.
  const hi = V(-0.1, 0.665, 0);
  const lo = V(-0.225, 0.315, 0);
  const dir = hi.clone().sub(lo).normalize();
  const L = hi.distanceTo(lo);
  add("rear_shock", "engine", cyl(lo, lo.clone().addScaledVector(dir, 0.17), 0.021, 0.021, 24));
  add("rear_shock", "chrome", cyl(lo.clone().addScaledVector(dir, 0.17), hi.clone().addScaledVector(dir, -0.04), 0.008, 0.008, 16));
  add("rear_shock", "engine", cyl(hi.clone().addScaledVector(dir, -0.08), hi, 0.025, 0.022, 24));
  add("rear_shock", "alloy", cyl(lo.clone().addScaledVector(dir, 0.055), lo.clone().addScaledVector(dir, 0.064), 0.034, 0.034, 28));
  add("rear_shock", "alloy", cyl(hi.clone().addScaledVector(dir, -0.09), hi.clone().addScaledVector(dir, -0.08), 0.034, 0.034, 28));
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * Math.PI * 2;
    add("rear_shock", "alloy", rbox(0.004, 0.006, 0.006, hi.clone().addScaledVector(dir, -0.1).add(V(Math.cos(a) * 0.033, 0, Math.sin(a) * 0.033)), [0, 0, 0], 0.001, 1));
  }
  const side = V(0, 0, 1).cross(dir).normalize();
  const pts = [];
  const len = L - 0.09 - 0.064, turns = 8.5, rC = 0.029;
  for (let i = 0; i <= 340; i += 1) {
    const t = i / 340, a = t * turns * Math.PI * 2;
    pts.push(lo.clone().addScaledVector(dir, 0.064 + t * len).addScaledVector(side, Math.cos(a) * rC).add(V(0, 0, Math.sin(a) * rC)));
  }
  add("rear_shock", "spring", new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 480, 0.0058, 7, false));
  for (const p of [hi, lo]) add("rear_shock", "frame", cyl(p.clone().setZ(-0.016), p.clone().setZ(0.016), 0.014, 0.014, 20));
  // Rocker and pull rods.
  for (const s of [-1, 1]) {
    add("rear_shock", "engine", extrudeSide([[-0.24, 0.33], [-0.185, 0.28], [-0.155, 0.302], [-0.215, 0.36]], s * 0.022 - 0.004, 0.008, 0.002, false));
    add("rear_shock", "engine", tube([V(-0.175, 0.29, s * 0.03), V(-0.09, 0.262, s * 0.03)], 0.008));
  }
}

/* ------------------------------------------------------------------ engine (oil-cooled 4-valve single) */
{
  add("crankcase", "engine", extrudeSide([E(0.14, 0.04), E(0.18, -0.06), E(0.15, -0.14), E(0.08, -0.17), E(-0.03, -0.17), E(-0.09, -0.14), E(-0.09, 0.05), E(0.04, 0.07)], -0.1, 0.2, 0.012));
  add("gearbox", "engine", extrudeSide([E(-0.07, 0.06), E(-0.06, -0.15), E(-0.12, -0.15), E(-0.17, -0.1), E(-0.185, -0.03), E(-0.165, 0.045), E(-0.12, 0.07)], -0.077, 0.154, 0.012));
  add("clutch_cover", "alloy", lathe([[0.09, 0], [0.088, 0.012], [0.08, 0.026], [0.058, 0.036], [0.03, 0.04], [0, 0.041]], V(0, 0, 1), V(CRANK.x - 0.04, CRANK.y + 0.0, 0.098), 64));
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * Math.PI * 2;
    const p = V(CRANK.x - 0.04 + Math.cos(a) * 0.083, CRANK.y + Math.sin(a) * 0.083, 0.1);
    add("clutch_cover", "chrome", cyl(p, p.clone().setZ(0.112), 0.0045, 0.0045, 6));
  }
  add("clutch_cover", "engine", lathe([[0.024, 0], [0.024, 0.006], [0, 0.006]], V(0, 0, 1), V(CRANK.x - 0.04, CRANK.y, 0.138), 40));
  add("stator_cover", "engine", lathe([[0.082, 0], [0.081, 0.014], [0.07, 0.03], [0.048, 0.042], [0.02, 0.047], [0, 0.048]], V(0, 0, -1), V(CRANK.x, CRANK.y - 0.06, -0.098), 64));
  add("stator_cover", "alloy", lathe([[0.022, 0], [0.022, 0.006], [0, 0.007]], V(0, 0, -1), V(CRANK.x, CRANK.y - 0.06, -0.146), 32));
  add("oil_filter", "alloy", lathe([[0.03, 0], [0.03, 0.014], [0.026, 0.02], [0, 0.021]], V(0, 0, 1), V(CRANK.x + 0.12, CRANK.y - 0.12, 0.098), 40));
  add("gearbox", "engine", extrudeSide([E(-0.07, 0.01), E(-0.07, -0.08), E(-0.12, -0.095), E(-0.17, -0.07), E(-0.17, 0.0), E(-0.12, 0.02)], -0.113, 0.016, 0.004));

  // Cylinder and head: stacked fins along the near-vertical axis.
  const finShape = (w, d, r) => {
    const s = new THREE.Shape(), hw = w / 2, hd = d / 2;
    s.moveTo(-hw + r, -hd); s.lineTo(hw - r, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + r);
    s.lineTo(hw, hd - r); s.quadraticCurveTo(hw, hd, hw - r, hd); s.lineTo(-hw + r, hd);
    s.quadraticCurveTo(-hw, hd, -hw, hd - r); s.lineTo(-hw, -hd + r); s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    return s;
  };
  const fin = (t, w, d, thick, part) => {
    const g = new THREE.ExtrudeGeometry(finShape(w, d, Math.min(w, d) * 0.3), { depth: thick, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 1, curveSegments: 6 });
    add(part, "fin", at(g.translate(0, 0, -thick / 2).rotateX(-Math.PI / 2).rotateZ(-TILT), onCyl(t)));
  };
  add("cylinder", "engine", cyl(onCyl(0.07), onCyl(0.185), 0.052, 0.052, 32));
  for (let i = 0; i < 9; i += 1) fin(0.08 + i * 0.012, 0.15, 0.135, 0.0042, "cylinder");
  add("cylinder_head", "engine", cyl(onCyl(0.185), onCyl(0.29), 0.054, 0.054, 32));
  for (let i = 0; i < 7; i += 1) fin(0.193 + i * 0.0125, 0.175 - i * 0.004, 0.158 - i * 0.003, 0.0045, "cylinder_head");
  add("cylinder_head", "engine", rbox(0.14, 0.042, 0.13, onCyl(0.31), [0, 0, -TILT], 0.018, 3));
  for (const [dx, dz] of [[-0.052, -0.05], [0.052, -0.05], [-0.052, 0.05], [0.052, 0.05]]) add("cylinder_head", "alloy", cyl(onCyl(0.33).addScaledVector(CYL_FWD, dx).setZ(dz), onCyl(0.336).addScaledVector(CYL_FWD, dx).setZ(dz), 0.005, 0.005, 6));
  add("cylinder_head", "engine", rbox(0.03, 0.05, 0.06, onCyl(0.24).addScaledVector(CYL_FWD, 0.072).setZ(0.02), [0, 0, -TILT - 0.6], 0.008));

  const plugBase = onCyl(0.24).setZ(0.075);
  const plugDir = V(-0.2, 0.3, 1).normalize();
  add("spark_plug", "steel", cyl(plugBase, plugBase.clone().addScaledVector(plugDir, 0.02), 0.009, 0.009, 6));
  add("spark_plug", "rubber", cyl(plugBase.clone().addScaledVector(plugDir, 0.02), plugBase.clone().addScaledVector(plugDir, 0.068), 0.011, 0.014, 20));
  add("spark_plug", "rubber", tube([plugBase.clone().addScaledVector(plugDir, 0.066), V(0.04, 0.76, 0.1), V(-0.03, 0.77, 0.05)], 0.0042));
  add("spark_plug", "plastic", rbox(0.06, 0.03, 0.035, V(-0.05, 0.765, 0.045), [0, 0, 0], 0.006));

  // Throttle body behind the head, boot to the airbox.
  const intake = onCyl(0.24).addScaledVector(CYL_FWD, -0.078);
  const tb = intake.clone().add(V(-0.07, 0.02, 0));
  add("throttle_body", "rubber", cyl(intake, tb.clone().add(V(0.02, -0.005, 0)), 0.024, 0.026, 24));
  add("throttle_body", "alloy", cyl(tb.clone().add(V(0.022, -0.005, 0)), tb.clone().add(V(-0.03, 0.008, 0)), 0.026, 0.026, 28));
  add("throttle_body", "plastic", rbox(0.03, 0.022, 0.02, tb.clone().add(V(0, 0.018, 0.03)), [0, 0, 0], 0.004));
  add("throttle_body", "rubber", tube([tb.clone().add(V(-0.03, 0.008, 0)), V(-0.18, 0.69, 0), V(-0.23, 0.69, 0)], 0.026, { radial: 20 }));
  add("air_filter", "plastic", rbox(0.2, 0.15, 0.17, V(-0.33, 0.7, 0), [0, 0, 0.08], 0.03, 3));
  add("air_filter", "plastic", rbox(0.04, 0.12, 0.15, V(-0.225, 0.695, 0), [0, 0, 0.08], 0.012, 2));

  // Oil cooler on the left of the downtube, lines to the engine.
  const oc = V(0.385, 0.64, -0.072);
  add("oil_cooler", "engine", rbox(0.022, 0.1, 0.09, oc, [0, 0, -0.12], 0.004));
  for (let i = 0; i < 12; i += 1) add("oil_cooler", "fin", rbox(0.024, 0.0018, 0.084, oc.clone().add(V(0.003 - i * 0.0006, -0.042 + i * 0.0076, 0)), [0, 0, -0.12], 0.0008, 1));
  for (const [dy, end] of [[0.045, V(0.12, 0.72, -0.07)], [-0.045, V(0.2, 0.36, -0.1)]]) add("oil_cooler", "rubber", tube([oc.clone().add(V(-0.012, dy, 0.02)), oc.clone().add(V(-0.06, dy, 0.03)), end], 0.0055));
}

/* ------------------------------------------------------------------ electrics under the seat */
{
  const b = V(-0.52, 0.77, 0);
  add("battery", "plastic", rbox(0.075, 0.11, 0.12, b, [0, 0, 0], 0.006));
  add("battery", "plate", cyl(b.clone().add(V(0, 0.056, 0.04)), b.clone().add(V(0, 0.068, 0.04)), 0.007, 0.007, 8));
  add("battery", "plastic", cyl(b.clone().add(V(0, 0.056, -0.04)), b.clone().add(V(0, 0.068, -0.04)), 0.007, 0.007, 8));
  add("ecu", "plastic", rbox(0.09, 0.025, 0.07, V(-0.64, 0.83, 0), [0, 0, 0], 0.006));
  const reg = V(-0.44, 0.62, 0.075);
  add("regulator", "engine", rbox(0.05, 0.06, 0.016, reg, [0, 0, 0], 0.003));
  for (let i = 0; i < 6; i += 1) add("regulator", "engine", rbox(0.048, 0.003, 0.012, reg.clone().add(V(0, -0.025 + i * 0.01, 0.01)), [0, 0, 0], 0.001, 1));
}

/* ------------------------------------------------------------------ exhaust: bronze header under the engine, angular silver muffler */
{
  const port = onCyl(0.24).addScaledVector(CYL_FWD, 0.085).setZ(0.03);
  const header = [port, port.clone().add(V(0.04, -0.05, 0.02)), V(0.25, 0.46, 0.06), V(0.245, 0.3, 0.075), V(0.2, 0.24, 0.085), V(0.05, 0.232, 0.095), V(-0.12, 0.25, 0.11), V(-0.28, 0.3, 0.135), V(-0.37, 0.4, 0.155), V(-0.4, 0.47, 0.16)];
  add("exhaust_header", "bronze", tube(header, 0.0175, { seg: 160, radial: 20, caps: false }));
  add("exhaust_header", "engine", cyl(port.clone().addScaledVector(CYL_FWD, -0.005), port.clone().addScaledVector(CYL_FWD, 0.012).add(V(0, -0.012, 0.004)), 0.028, 0.025, 6));

  // Faceted can: hexagonal sections lofted along a gently rising axis.
  const m0 = V(-0.39, 0.505, 0.162), m1 = V(-0.875, 0.665, 0.148);
  const ax = m1.clone().sub(m0).normalize();
  const up = V(0, 1, 0).sub(ax.clone().multiplyScalar(ax.y)).normalize();
  const side = ax.clone().cross(up).normalize();
  const hex = (t, h, w) => {
    const c = m0.clone().lerp(m1, t);
    return [[0, 1], [0.85, 0.55], [0.9, -0.45], [0, -1], [-0.85, -0.5], [-0.8, 0.6]].map(([a, b]) => c.clone().addScaledVector(side, a * w).addScaledVector(up, b * h));
  };
  const rings = [hex(0, 0.03, 0.03), hex(0.08, 0.055, 0.05), hex(0.22, 0.072, 0.058), hex(0.85, 0.075, 0.058), hex(0.96, 0.068, 0.052)];
  add("muffler", "alloy", loft(rings));
  add("muffler", "engine", loft([hex(0.955, 0.07, 0.054), hex(1.0, 0.062, 0.048), hex(1.02, 0.03, 0.025)]));
  add("muffler", "plastic", cyl(m1.clone().addScaledVector(ax, 0.005), m1.clone().addScaledVector(ax, 0.03), 0.02, 0.02, 20));
  add("muffler", "frame", tube([m0.clone().lerp(m1, 0.55).addScaledVector(up, 0.07), V(-0.66, 0.86, 0.075)], 0.008));
}

/* ------------------------------------------------------------------ drivetrain (chain on the left) */
{
  add("front_sprocket", "steel", sprocket(FRONT_SPROCKET, 14, 0.029, 0.036, 0.0065));
  add("rear_sprocket", "steel", sprocket(RA.clone().setZ(CHAIN_Z), 43, 0.1, 0.107, 0.006, 6, 0.02, 0.066));
  add("rear_sprocket", "alloy", lathe([[0.045, 0], [0.05, 0.01], [0.05, 0.028], [0.04, 0.033]], V(0, 0, 1), RA.clone().setZ(CHAIN_Z), 40));

  const circ = (c, r) => Array.from({ length: 240 }, (_, i) => [c.x + Math.cos((i / 240) * Math.PI * 2) * r, c.y + Math.sin((i / 240) * Math.PI * 2) * r]);
  const pts = [...circ(FRONT_SPROCKET, 0.0335), ...circ(RA, 0.1035)].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const p of pts) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), p) <= 0) lower.pop(); lower.push(p); }
  for (const p of [...pts].reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), p) <= 0) upper.pop(); upper.push(p); }
  const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  const segs = hull.map((p, i) => { const q = hull[(i + 1) % hull.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
  const total = segs.reduce((s, v) => s + v, 0);
  const n = Math.round(total / 0.0127);
  const step = total / n;
  const pointAt = (d) => {
    let i = 0;
    while (d > segs[i]) { d -= segs[i]; i = (i + 1) % hull.length; }
    const p = hull[i], q = hull[(i + 1) % hull.length], t = d / segs[i];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  };
  const plates = [], rollers = [];
  for (let k = 0; k < n; k += 1) {
    const a = pointAt(k * step), b = pointAt(((k + 1) % n) * step);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const off = k % 2 ? 0.0062 : 0.0045;
    for (const s of [-1, 1]) plates.push(new THREE.BoxGeometry(0.0175, 0.0098, 0.0014).rotateZ(ang).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, CHAIN_Z + s * off));
    rollers.push(new THREE.CylinderGeometry(0.0038, 0.0038, 0.0085, 8).rotateX(Math.PI / 2).translate(a[0], a[1], CHAIN_Z));
  }
  add("chain", "chain", plates, rollers);
  const top = hull.filter((p) => p[1] > 0.38 && p[0] < -0.12 && p[0] > -0.62).sort((p, q) => p[0] - q[0]);
  if (top.length > 1) {
    const a = V(top[0][0], top[0][1], CHAIN_Z), b = V(top.at(-1)[0], top.at(-1)[1], CHAIN_Z);
    const d = b.clone().sub(a), ang = Math.atan2(d.y, d.x);
    const mid = a.clone().add(b).multiplyScalar(0.5).add(V(0, 0.022, 0));
    add("chain", "plastic", rbox(d.length() * 0.9, 0.004, 0.034, mid, [0, 0, ang], 0.0015, 1));
    add("chain", "plastic", rbox(d.length() * 0.9, 0.026, 0.003, mid.clone().add(V(0, -0.011, -0.016)), [0, 0, ang], 0.0012, 1));
  }
}

/* ------------------------------------------------------------------ fuel tank and shrouds */
{
  // Black tank top: low at the seat, highest just behind the steering head.
  const us = [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1];
  const yt = table(us, [0.885, 0.925, 0.968, 0.99, 0.995, 0.985, 0.955]);
  const yb = table(us, [0.8, 0.8, 0.805, 0.815, 0.83, 0.85, 0.875]);
  const hw = table(us, [0.095, 0.12, 0.14, 0.15, 0.148, 0.135, 0.1]);
  const x0 = -0.09, x1 = 0.35;
  const round = (d) => Math.sqrt(Math.max(0, 1 - d * d));
  const rings = [];
  for (let i = 0; i <= 48; i += 1) {
    const u = i / 48;
    const e = u < 0.05 ? 0.35 + 0.65 * round((0.05 - u) / 0.05) : u > 0.82 ? 0.22 + 0.78 * round((u - 0.82) / 0.18) : 1;
    const top = yt(u), bot = yb(u), mid = (top + bot) / 2, hh = (top - bot) / 2;
    const ring = [];
    for (let j = 0; j < 64; j += 1) {
      const [c, s] = se((j / 64) * Math.PI * 2, 2.8);
      const z = hw(u) * c * (s < 0 ? 1 + 0.25 * s : 1 - 0.12 * s * s);
      ring.push(V(x0 + (x1 - x0) * u, mid + hh * s * e + (1 - e) * hh * 0.35, z * e));
    }
    rings.push(ring);
  }
  add("fuel_tank", "black_paint", loft(rings));
  const cu = 0.55;
  const capP = V(x0 + (x1 - x0) * cu, yt(cu) - 0.003, 0);
  add("fuel_tank", "alloy", lathe([[0.046, 0], [0.045, 0.004], [0.038, 0.007], [0, 0.008]], V(-0.02, 1, 0), capP, 48));
  add("fuel_tank", "engine", rbox(0.03, 0.006, 0.012, capP.clone().add(V(0, 0.008, 0)), [0, 0, 0], 0.002, 1));

  // The big red shroud: from the fork, under the tank, back under the seat front and low over
  // the engine. A curved surface between measured top and bottom edges, bulging outward.
  const lin = (pts) => (x) => {
    for (let k = 0; k < pts.length - 1; k += 1) {
      const [xa, ya] = pts[k], [xb, yb2] = pts[k + 1];
      if (x <= xb) return ya + ((yb2 - ya) * Math.max(0, x - xa)) / (xb - xa);
    }
    return pts.at(-1)[1];
  };
  const TOP = lin([[-0.39, 0.705], [-0.24, 0.8], [-0.09, 0.875], [0.1, 0.9], [0.32, 0.918], [0.355, 0.885], [0.37, 0.8]]);
  const BOT = lin([[-0.39, 0.585], [-0.33, 0.548], [-0.09, 0.548], [0.08, 0.66], [0.32, 0.712], [0.37, 0.8]]);
  const X0 = -0.39, X1 = 0.37;
  const shroudAt = (x, v, s, lift = 0) => {
    const t = TOP(x), b = BOT(x), u = (x - X0) / (X1 - X0);
    const bulge = 0.03 * Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, u * 1.08 + 0.02));
    return V(x, b + (t - b) * v, s * (0.13 + 0.012 * u + bulge + lift));
  };
  const onShroud = (s, x0, x1, v0, v1, lift = 0.0025) => sheet(12, 6, (u, v) => shroudAt(x0 + (x1 - x0) * u, v0 + (v1 - v0) * v, s, lift));
  for (const s of [-1, 1]) {
    add("body_panels", "paint", sheet(48, 18, (u, v) => shroudAt(X0 + (X1 - X0) * u, v, s)));
    // Rolled edges so the panel reads as moulded plastic, not a sheet.
    const edge = (f) => tube(Array.from({ length: 25 }, (_, k) => f(X0 + ((X1 - X0) * k) / 24)), 0.004, { seg: 96, radial: 8 });
    add("body_panels", "paint", edge((x) => shroudAt(x, 1, s, -0.002)), edge((x) => shroudAt(x, 0, s, -0.002)));
    // Black graphics and the black lower scoop, as on the "Black Sports Red" scheme.
    add("body_panels", "black_paint", onShroud(s, -0.31, -0.27, 0.12, 0.78), onShroud(s, -0.31, -0.14, 0.12, 0.3));
    add("body_panels", "black_paint", onShroud(s, -0.05, 0.3, 0.8, 0.97));
    add("body_panels", "plastic", onShroud(s, 0.2, 0.365, 0.0, 0.4));
  }
}

/* ------------------------------------------------------------------ seat and side covers */
{
  // One-piece seat: lowest at the rider (825 mm), stepping up to the pillion.
  const us = [0, 0.1, 0.3, 0.5, 0.68, 0.85, 1];
  const yt = table(us, [0.89, 0.85, 0.828, 0.835, 0.885, 0.93, 0.935]);
  const yb = table(us, [0.825, 0.79, 0.765, 0.775, 0.82, 0.865, 0.885]);
  const hw = table(us, [0.06, 0.115, 0.13, 0.128, 0.118, 0.1, 0.07]);
  const x0 = -0.06, x1 = -0.9;
  const rings = [];
  for (let i = 0; i <= 48; i += 1) {
    const u = i / 48;
    const e = Math.min(1, 0.25 + 0.75 * Math.min(1, Math.min(u, 1 - u) / 0.05) ** 0.5);
    const top = yt(u), bot = yb(u), mid = (top + bot) / 2, hh = (top - bot) / 2;
    const ring = [];
    for (let j = 0; j < 52; j += 1) {
      const [c, sn] = se((j / 52) * Math.PI * 2, 4);
      const crown = sn > 0 ? 0.008 * (1 - c * c) : 0;
      ring.push(V(x0 + (x1 - x0) * u, mid + (hh * sn + crown) * e, hw(u) * c * e));
    }
    rings.push(ring);
  }
  add("seat", "seat", loft(rings));

  // Black side covers under the seat, and the black tail cowl under the pillion.
  for (const s of [-1, 1]) {
    add("body_panels", "plastic", extrudeSide([[-0.39, 0.79], [-0.66, 0.86], [-0.68, 0.81], [-0.6, 0.67], [-0.39, 0.66]], s > 0 ? 0.105 : -0.121, 0.016, 0.005, false));
  }
  const cowl = [];
  for (let i = 0; i <= 20; i += 1) {
    const u = i / 20, x = -0.62 - u * 0.33;
    const top = 0.87 + u * 0.03, bot = 0.8 + u * 0.065, hw2 = 0.12 - u * 0.055;
    const e = u > 0.9 ? 0.6 + 0.4 * Math.cos(((u - 0.9) / 0.1) * Math.PI / 2) : 1;
    const ring = [];
    for (let j = 0; j < 36; j += 1) {
      const [c, sn] = se((j / 36) * Math.PI * 2, 3);
      ring.push(V(x, (top + bot) / 2 + ((top - bot) / 2) * sn * e, hw2 * c * e));
    }
    cowl.push(ring);
  }
  add("body_panels", "plastic", loft(cowl));
}

/* ------------------------------------------------------------------ tail: lamp, long rear fender, plate, indicators, hugger */
{
  add("taillamp", "plastic", rbox(0.025, 0.035, 0.11, V(-0.955, 0.875, 0), [0, 0, 0.2], 0.01, 3));
  add("taillamp", "red_lens", rbox(0.012, 0.028, 0.102, V(-0.967, 0.877, 0), [0, 0, 0.2], 0.006, 3));
  // Long rear fender hanging down behind the wheel, carrying the plate.
  add("mudguards", "plastic", extrudeSide([[-0.9, 0.845], [-0.96, 0.835], [-1.18, 0.5], [-1.175, 0.47], [-1.145, 0.48], [-0.93, 0.79]], -0.055, 0.11, 0.006, false));
  add("mudguards", "plastic", channel([V(-0.4, 0.6, 0), V(-0.53, 0.655, 0), V(-0.66, 0.68, 0), V(-0.78, 0.66, 0)], () => 0.07, 0.03, 20));
  const pc = V(-1.1, 0.6, 0), pr = [0, 0, -0.58];
  add("mudguards", "plate", rbox(0.004, 0.11, 0.2, pc, pr, 0.0015, 1));
  add("mudguards", "plate_text", rbox(0.0045, 0.104, 0.194, pc.clone().add(V(-0.0008, 0, 0)), pr, 0.0015, 1));
  add("mudguards", "plate", rbox(0.005, 0.096, 0.186, pc.clone().add(V(-0.0014, 0, 0)), pr, 0.0015, 1));
  const n = V(-Math.cos(0.58), -Math.sin(0.58), 0); // plate face normal (back-down)
  const tAlong = V(-Math.sin(0.58), Math.cos(0.58), 0); // up the plate
  const glyph = (cy, cz, w) => {
    const base = pc.clone().addScaledVector(n, 0.003).addScaledVector(tAlong, cy);
    const g = [rbox(0.006, 0.004, w, base.clone().addScaledVector(tAlong, 0.012), pr, 0.001, 1).translate(0, 0, cz)];
    for (let k = 0; k < Math.round(w / 0.016); k += 1) g.push(rbox(0.006, 0.022, 0.0035, base, pr, 0.001, 1).translate(0, 0, cz - w / 2 + 0.006 + k * 0.016));
    return g;
  };
  add("mudguards", "plate_text", glyph(0.02, -0.03, 0.09), glyph(0.02, 0.05, 0.05), glyph(-0.025, 0, 0.15));
  add("taillamp", "red_lens", rbox(0.006, 0.02, 0.05, V(-1.155, 0.52, 0), pr, 0.003));
  for (const s of [-1, 1]) {
    const tip = V(-1.02, 0.745, s * 0.15);
    add("indicators", "rubber", tube([V(-1.01, 0.74, s * 0.05), tip], 0.006));
    add("indicators", "plastic", lathe([[0, -0.028], [0.011, -0.024], [0.015, -0.006], [0.016, 0]], V(-1, 0, 0), tip, 24));
    add("indicators", "amber_lens", lathe([[0.016, 0], [0.012, 0.01], [0, 0.013]], V(-1, 0, 0), tip, 24));
  }
}

/* ------------------------------------------------------------------ controls, pegs, stand */
{
  // Serrated off-road footpegs behind the engine; pillion pegs above the muffler.
  for (const s of [-1, 1]) {
    add("footpegs", "engine", extrudeSide([[-0.1, 0.43], [-0.11, 0.35], [-0.18, 0.34], [-0.2, 0.38]], s > 0 ? 0.105 : -0.117, 0.012, 0.003, false));
    const peg = V(-0.155, 0.365, s * 0.165);
    add("footpegs", "steel", rbox(0.048, 0.014, 0.1, peg, [0, 0, 0], 0.003));
    for (let k = 0; k < 5; k += 1) for (const dx of [-0.02, 0.02]) add("footpegs", "steel", rbox(0.004, 0.008, 0.008, peg.clone().add(V(dx, 0.009, -0.04 + k * 0.02)), [0, 0, 0], 0.001, 1));
    add("footpegs", "engine", tube([V(-0.36, 0.73, s * 0.088), V(-0.4, 0.68, s * 0.125), V(-0.42, 0.65, s * 0.15)], 0.009));
    add("footpegs", "rubber", lathe([[0, 0], [0.013, 0], [0.014, 0.01], [0.013, 0.075], [0, 0.078]], V(0, 0, s), V(-0.42, 0.65, s * 0.15), 18));
  }
  // Gear lever, left: shaft on the gearbox, toe peg ahead of the footpeg.
  add("gear_lever", "steel", cyl(V(-0.06, 0.385, -0.077), V(-0.06, 0.385, -0.125), 0.007, 0.007, 12));
  add("gear_lever", "frame", tube([V(-0.06, 0.385, -0.125), V(-0.03, 0.37, -0.15), V(0.0, 0.36, -0.16)], 0.0065));
  add("gear_lever", "rubber", lathe([[0, 0], [0.011, 0], [0.012, 0.045], [0, 0.047]], V(0, 0, -1), V(0.0, 0.36, -0.16), 16));
  // Toothed brake pedal, right, and its master cylinder.
  const bp = V(-0.14, 0.35, 0.122);
  add("brake_pedal", "steel", cyl(bp.clone().setZ(0.1), bp.clone().setZ(0.13), 0.009, 0.009, 16));
  add("brake_pedal", "frame", tube([bp.clone().setZ(0.13), V(-0.07, 0.335, 0.14), V(0.0, 0.33, 0.142)], 0.007));
  add("brake_pedal", "steel", rbox(0.04, 0.009, 0.032, V(0.01, 0.333, 0.142), [0, 0, 0.05], 0.003));
  for (let k = 0; k < 4; k += 1) add("brake_pedal", "steel", rbox(0.004, 0.007, 0.03, V(-0.004 + k * 0.009, 0.341, 0.142), [0, 0, 0], 0.001, 1));
  add("brake_pedal", "frame", tube([bp.clone().setZ(0.118), V(-0.13, 0.29, 0.112)], 0.006));
  // Side stand, left, folded.
  const sp = V(-0.06, 0.265, -0.09);
  add("side_stand", "chrome", cyl(sp.clone().setZ(-0.085), sp.clone().setZ(-0.115), 0.01, 0.01, 6));
  add("side_stand", "frame", tube([sp.clone().setZ(-0.1), V(-0.23, 0.275, -0.118), V(-0.38, 0.29, -0.128)], 0.012, { seg: 24 }));
  add("side_stand", "frame", rbox(0.055, 0.012, 0.035, V(-0.4, 0.292, -0.13), [0, 0.1, 0.05], 0.004));
}

await writeGlb({ parts, materials: MATERIALS, out: OUT, sceneName: "pangre_xpulse_200_4v" });
