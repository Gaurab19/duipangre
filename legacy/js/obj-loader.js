// Small Wavefront OBJ loader for the user-supplied Vespa model.
function parseVespaOBJ(text) {
  const vertices = [], normals = [], uvs = [], segments = [];
  let groupName = "Vespa", materialName = "", current = null;
  const begin = () => current = { name: groupName, material: materialName, positions: [], normals: [], uvs: [], zmin: Infinity, zmax: -Infinity };
  const flush = () => {
    if (current?.positions.length) segments.push(current);
    current = null;
  };
  const index = (raw, list, stride) => {
    const n = Number.parseInt(raw, 10);
    return (n < 0 ? list.length / stride + n : n - 1) * stride;
  };
  const emitVertex = token => {
    const [v, vt, vn] = token.split("/");
    const vi = index(v, vertices, 3), xyz = vertices.slice(vi, vi + 3);
    current.positions.push(...xyz);
    current.zmin = Math.min(current.zmin, xyz[2]); current.zmax = Math.max(current.zmax, xyz[2]);
    if (vt) { const ti = index(vt, uvs, 2); current.uvs.push(uvs[ti], uvs[ti + 1]); }
    else current.uvs.push(0, 0);
    if (vn) { const ni = index(vn, normals, 3); current.normals.push(normals[ni], normals[ni + 1], normals[ni + 2]); }
    else current.normals.push(0, 0, 0);
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line[0] === "#") continue;
    const fields = line.split(/\s+/), type = fields[0];
    if (type === "v") vertices.push(Number(fields[1]), Number(fields[2]), Number(fields[3]));
    else if (type === "vn") normals.push(Number(fields[1]), Number(fields[2]), Number(fields[3]));
    else if (type === "vt") uvs.push(Number(fields[1]), Number(fields[2]));
    else if (type === "g" || type === "o") { flush(); groupName = fields.slice(1).join(" ") || "Vespa"; }
    else if (type === "usemtl") { flush(); materialName = fields.slice(1).join(" "); }
    else if (type === "f") {
      if (!current) begin();
      const points = fields.slice(1);
      for (let i = 1; i < points.length - 1; i++) {
        emitVertex(points[0]); emitVertex(points[i]); emitVertex(points[i + 1]);
      }
    }
  }
  flush();

  const root = new THREE.Group(), parts = {};
  const textureLoader = new THREE.TextureLoader();
  const texture = name => {
    const t = textureLoader.load(`assets/vespa/Texture/${name}`);
    t.encoding = THREE.sRGBEncoding;
    return t;
  };
  const maps = {
    body: texture("Base_di.png"), bodyBump: texture("Base_bp.png"), bodySpec: texture("Base_sp.png"),
    tires: texture("Tire_di.png"), accessories: texture("acc_Front_di.png"), engine: texture("engine_back_di.png")
  };
  const materialConfig = {
    VRayMtl2SG: { color:0x92ba9d, map:maps.body, bumpMap:maps.bodyBump, specularMap:maps.bodySpec, shininess:42 },
    VRayMtl3SG: { color:0x9a9d98, map:maps.accessories, shininess:70 },
    VRayMtl4SG: { color:0x8b8d89, map:maps.tires, shininess:35 },
    VRayMtl5SG: { color:0x666a69, map:maps.engine, shininess:52 },
    VRayMtl6SG: { color:0x282a29, map:maps.tires, shininess:15 },
    VRayMtl7SG: { color:0x292827, shininess:24 },
    VRayMtl8SG: { color:0x9c9e9b, map:maps.engine, shininess:90 },
    VRayMtl9SG: { color:0xfff4dc, map:maps.body, shininess:90 },
    VRayMtl10SG: { color:0x777a76, map:maps.accessories, shininess:65 },
    VRayMtl11SG: { color:0xc2c6c3, map:maps.body, shininess:110 }
  };
  const partFor = segment => {
    const name = segment.name.toLowerCase();
    if (name.includes("front_tire")) return (segment.zmin + segment.zmax) / 2 > 0 ? "ftyre" : "rtyre";
    if (name.includes("vespa_tire")) return (segment.zmin + segment.zmax) / 2 > 0 ? "ftyre" : "rtyre";
    if (name.includes("jok_") || name.includes("seat")) return "seat";
    if (name.includes("mirror")) return "mirrors";
    if (name.includes("shockbreaker")) return "monoshock";
    if (name.includes("exhaust")) return "muffler";
    if (name.includes("engine_back")) return "cvt";
    if (name.includes("lamp")) return "headlamp";
    return "scooterbody";
  };
  const explode = {
    scooterbody:[0,0,3], ftyre:[2,0,1], rtyre:[-2,0,1], seat:[0,2,-1],
    cvt:[-2,-1,1], headlamp:[2,2,0], mirrors:[0,3,0], monoshock:[-1,2,1], muffler:[-2,-1,2]
  };
  const material = name => {
    const config = materialConfig[name] || { color:0x777873, shininess:45 };
    return new THREE.MeshPhongMaterial({ ...config, side:THREE.DoubleSide });
  };
  for (const segment of segments) {
    const id = partFor(segment);
    if (!parts[id]) {
      const group = new THREE.Group();
      group.userData = { partId:id, explode:new THREE.Vector3(...(explode[id] || [0,0,0])) };
      parts[id] = group; root.add(group);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(segment.positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(segment.normals, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(segment.uvs, 2));
    if (segment.normals.every(n => n === 0)) geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material(segment.material));
    mesh.name = segment.name; mesh.userData.partId = id; parts[id].add(mesh);
  }
  root.rotation.y = Math.PI / 2; // Source OBJ has its length on Z; the app uses +X as the front.
  const bounds = new THREE.Box3().setFromObject(root);
  const center = bounds.getCenter(new THREE.Vector3()), size = bounds.getSize(new THREE.Vector3());
  const scale = 2 / Math.max(size.x, size.y, size.z);
  root.scale.setScalar(scale);
  root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
  return { root, parts };
}

async function loadVespaModel() {
  const response = await fetch("assets/vespa/Vespa.obj");
  if (!response.ok) throw new Error("Could not read assets/vespa/Vespa.obj");
  return parseVespaOBJ(await response.text());
}
