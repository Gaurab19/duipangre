const DUKE_GROUP_IDS = DUKE_PART_IDS;

function dukePartFor(x, y, z) {
  const az = Math.abs(z);
  if (x > .60 && y < .54) return "ftyre";
  if (x < -.60 && y < .54) return "rtyre";
  if (x < .15 && x > -.46 && y > .26 && y < .41 && az < .11) return "chain";
  if (x < -.40 && y < .46 && az > .07) return "muffler";
  if (x < -.80 && y > .44 && y < .60) return "taillamp";
  if (x > .80 && y > .50 && y < .62) return "headlamp";
  if (y > .96 && az > .12) return "mirrors";
  if (x < -.58 && y > .62) return "seat";
  if (x > .46 && y > .46) return "forks";
  if (x < -.55 && y > .40 && y < .66) return "monoshock";
  if (x < -.30 && x > -.72 && y < .50) return "swingarm";
  if (x > -.12 && x < .52 && y > .68) return "tank";
  if (x > -.10 && x < .42 && y > .48 && y <= .70) return "cylinder";
  if (x > -.34 && x < .45 && y > .18 && y <= .50) return "crankcase";
  if (x < -.08 && x > -.50 && y > .50 && y <= .72) return "battery";
  if (x > .14 && x < .52 && y > .30 && y <= .52) return "header";
  if (az > .22 && y > .50) return "mirrors";
  return "frame";
}

const DUKE_COLORS = {
  frame: 0xf06a1f, ftyre: 0x151619, rtyre: 0x151619, forks: 0x2a2d32,
  tank: 0x24272b, seat: 0x1d1f22, headlamp: 0xdfe7ee, taillamp: 0xb11f1a,
  mirrors: 0x1b1d20, chain: 0x62686d, muffler: 0x4f565d, swingarm: 0x25282c,
  monoshock: 0xf08a1e, cylinder: 0x5e656c, crankcase: 0x454c52,
  battery: 0x191b1d, header: 0x777e85
};
const DUKE_MATERIALS = {
  ftyre: { metalness: .05, roughness: .92 },
  rtyre: { metalness: .05, roughness: .92 },
  tank: { metalness: .45, roughness: .36 },
  frame: { metalness: .32, roughness: .44 },
  seat: { metalness: .03, roughness: .95 },
  headlamp: { metalness: .08, roughness: .22 },
  taillamp: { metalness: .12, roughness: .28 },
  mirrors: { metalness: .14, roughness: .65 },
  chain: { metalness: .55, roughness: .5 },
  muffler: { metalness: .6, roughness: .42 },
  swingarm: { metalness: .2, roughness: .62 },
  monoshock: { metalness: .32, roughness: .5 },
  forks: { metalness: .42, roughness: .44 },
  cylinder: { metalness: .38, roughness: .56 },
  crankcase: { metalness: .34, roughness: .58 },
  battery: { metalness: .06, roughness: .86 },
  header: { metalness: .64, roughness: .45 }
};

function parseDukeSTL(buffer) {
  const view = new DataView(buffer);
  const triangles = view.getUint32(80, true);
  if (!triangles || buffer.byteLength < 84 + triangles * 50) throw new Error("Invalid Duke STL file");

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < triangles; i++) {
    let at = 84 + i * 50 + 12;
    for (let v = 0; v < 3; v++, at += 12) {
      const x = view.getFloat32(at, true), y = view.getFloat32(at + 4, true), z = view.getFloat32(at + 8, true);
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
  }
  if (![minX, minY, minZ, maxX, maxY, maxZ].every(Number.isFinite)) throw new Error("Duke STL has no readable vertices");

  const scale = 2 / Math.max(maxX - minX, maxY - minY, maxZ - minZ);
  const ox = (minX + maxX) / 2, oz = (minZ + maxZ) / 2;
  const appX = z => (z - oz) * scale;
  const appY = y => (y - minY) * scale;
  const appZ = x => -(x - ox) * scale;
  const counts = Object.fromEntries(DUKE_GROUP_IDS.map(id => [id, 0]));

  for (let i = 0; i < triangles; i++) {
    let at = 84 + i * 50 + 12, cx = 0, cy = 0, cz = 0;
    for (let v = 0; v < 3; v++, at += 12) {
      cx += appX(view.getFloat32(at + 8, true));
      cy += appY(view.getFloat32(at + 4, true));
      cz += appZ(view.getFloat32(at, true));
    }
    counts[dukePartFor(cx / 3, cy / 3, cz / 3)]++;
  }

  const positions = {}, normals = {};
  for (const id of DUKE_GROUP_IDS) {
    positions[id] = new Float32Array(counts[id] * 9);
    normals[id] = new Float32Array(counts[id] * 9);
  }
  const used = Object.fromEntries(DUKE_GROUP_IDS.map(id => [id, 0]));

  for (let i = 0; i < triangles; i++) {
    let at = 84 + i * 50, cx = 0, cy = 0, cz = 0;
    const vertices = [];
    at += 12;
    for (let v = 0; v < 3; v++, at += 12) {
      const x = appX(view.getFloat32(at + 8, true));
      const y = appY(view.getFloat32(at + 4, true));
      const z = appZ(view.getFloat32(at, true));
      vertices.push(x, y, z); cx += x; cy += y; cz += z;
    }
    const id = dukePartFor(cx / 3, cy / 3, cz / 3);
    const write = used[id] * 9, target = positions[id], targetNormals = normals[id];
    at = 84 + i * 50;
    const nx = view.getFloat32(at + 8, true);
    const ny = view.getFloat32(at + 4, true);
    const nz = -view.getFloat32(at, true);
    for (let v = 0; v < 3; v++) {
      const n = write + v * 3;
      target[n] = vertices[v * 3]; target[n + 1] = vertices[v * 3 + 1]; target[n + 2] = vertices[v * 3 + 2];
      targetNormals[n] = nx; targetNormals[n + 1] = ny; targetNormals[n + 2] = nz;
    }
    used[id]++;
  }

  const root = new THREE.Group(), parts = {};
  root.userData.source = "duke";
  for (const id of DUKE_GROUP_IDS) {
    if (!counts[id]) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions[id], 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals[id], 3));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const tuned = DUKE_MATERIALS[id] || {};
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color: DUKE_COLORS[id] || 0x8e969b,
      metalness: tuned.metalness ?? .28,
      roughness: tuned.roughness ?? .58,
      side: THREE.DoubleSide
    }));
    mesh.name = id;
    mesh.userData.partId = id;
    const group = new THREE.Group();
    group.userData = { partId: id };
    group.add(mesh);
    const center = geometry.boundingBox.getCenter(new THREE.Vector3());
    group.userData.explode = new THREE.Vector3(center.x * .32, (center.y - .5) * .2, center.z * .6);
    parts[id] = group;
    root.add(group);
  }
  return { root, parts };
}

async function loadDukeModel() {
  const response = await fetch("assets/duke/duke.stl");
  if (!response.ok) throw new Error("Could not read assets/duke/duke.stl");
  return parseDukeSTL(await response.arrayBuffer());
}
