import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { MTLLoader } from "three/examples/jsm/loaders/MTLLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vehicle3DAsset } from "@/domain/types";
import { finalizeModel, type BuiltModel } from "./model";

/**
 * Loaders for mesh assets. Each one produces groups named with the
 * standard mesh names (see meshMap.ts) so parts become clickable.
 *
 * The Duke and Vespa meshes were supplied by the project owner; their
 * licence is unknown, so the UI labels them as not cleared for public use.
 */

/** Scale a model so its longest side is `length` metres, sit it on y = 0 and centre it. */
function normalise(root: THREE.Group, length: number) {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const s = length / Math.max(size.x, size.y, size.z);
  root.scale.multiplyScalar(s);
  const b2 = new THREE.Box3().setFromObject(root);
  const c = b2.getCenter(new THREE.Vector3());
  root.position.sub(new THREE.Vector3(c.x, b2.min.y, c.z));
  const wrap = new THREE.Group();
  wrap.add(root);
  return wrap;
}

const PAINT_NODES = new Set(["fuel_tank", "fairing", "body_panels", "body", "bodywork", "mudguards"]);
const METAL_NODES = new Set(["front_fork", "fork", "forks", "exhaust_header", "muffler", "front_brake", "rear_brake", "chain", "front_sprocket", "rear_sprocket", "swingarm"]);
const LAMP_NODES = new Set(["headlamp", "taillamp"]);

function upgradeToPhysical(std: THREE.MeshStandardMaterial, opts: { clearcoat: number; clearcoatRoughness: number; envMapIntensity: number; roughness?: number }): THREE.MeshPhysicalMaterial {
  const phys = new THREE.MeshPhysicalMaterial({
    color: std.color.clone(),
    map: std.map,
    normalMap: std.normalMap,
    normalScale: std.normalScale.clone(),
    roughnessMap: std.roughnessMap,
    metalnessMap: std.metalnessMap,
    aoMap: std.aoMap,
    aoMapIntensity: std.aoMapIntensity,
    bumpMap: std.bumpMap,
    bumpScale: std.bumpScale,
    emissive: std.emissive.clone(),
    emissiveMap: std.emissiveMap,
    emissiveIntensity: std.emissiveIntensity,
    metalness: std.metalness,
    roughness: opts.roughness ?? std.roughness,
    transparent: std.transparent,
    opacity: std.opacity,
    side: std.side,
    clearcoat: opts.clearcoat,
    clearcoatRoughness: opts.clearcoatRoughness,
    envMapIntensity: opts.envMapIntensity,
  });
  phys.name = std.name;
  std.dispose();
  return phys;
}

/**
 * Polish GLB materials at load time so painted tanks catch studio clearcoat,
 * metals gleam under lightformers, lamps read as optical glass, and tyres stay matte rubber.
 */
function enhanceMaterials(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;

    let partKey = "";
    for (let n: THREE.Object3D | null = m; n; n = n.parent) {
      const k = n.name.toLowerCase().replace(/[\s-]+/g, "_").replace(/\.\d+$/, "").replace(/_(left|right|l|r|\d+)$/, "");
      if (PAINT_NODES.has(k) || METAL_NODES.has(k) || LAMP_NODES.has(k) || k === "front_wheel" || k === "rear_wheel" || k === "wheel_front" || k === "wheel_rear") {
        partKey = k;
        break;
      }
    }

    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const next = mats.map((mat) => {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
      const lum = mat.color.r * 0.299 + mat.color.g * 0.587 + mat.color.b * 0.114;
      if (LAMP_NODES.has(partKey)) {
        if (mat instanceof THREE.MeshPhysicalMaterial) {
          mat.clearcoat = 1;
          mat.clearcoatRoughness = 0.06;
          mat.envMapIntensity = 1.75;
          return mat;
        }
        return upgradeToPhysical(mat, { clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.75, roughness: Math.min(mat.roughness, 0.14) });
      }
      if (PAINT_NODES.has(partKey) && mat.metalness < 0.45 && mat.roughness < 0.72 && lum > 0.07) {
        if (mat instanceof THREE.MeshPhysicalMaterial) {
          mat.clearcoat = Math.max(mat.clearcoat, 0.7);
          mat.clearcoatRoughness = 0.12;
          mat.envMapIntensity = 1.25;
          return mat;
        }
        return upgradeToPhysical(mat, { clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 1.25 });
      }
      if ((partKey === "front_wheel" || partKey === "rear_wheel" || partKey === "wheel_front" || partKey === "wheel_rear") && mat.metalness < 0.2 && lum < 0.15) {
        mat.roughness = Math.max(mat.roughness, 0.86);
        mat.metalness = 0;
        mat.envMapIntensity = 0.7;
        return mat;
      }
      if (METAL_NODES.has(partKey) || mat.metalness >= 0.5) {
        mat.envMapIntensity = Math.max(mat.envMapIntensity, 1.45);
        return mat;
      }
      mat.envMapIntensity = Math.max(mat.envMapIntensity, 1.1);
      return mat;
    });
    m.material = Array.isArray(m.material) ? next : next[0];
  });
}

/* ---------------- Prepared GLB from a URL ---------------- */

/**
 * Loads a GLB produced by our asset pipeline (e.g. scripts/convert-duke-stl.mjs)
 * or exported from Blender with the standard mesh names.
 */
export async function loadGlbUrl(url: string, signal?: AbortSignal, length = 2.05): Promise<BuiltModel> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Could not download the model (${res.status}).`);
  const gltf = await new GLTFLoader().parseAsync(await res.arrayBuffer(), "");
  enhanceMaterials(gltf.scene);
  const holder = new THREE.Group();
  holder.add(gltf.scene);
  return finalizeModel(normalise(holder, length));
}

/* ---------------- Vespa OBJ (textured, grouped by object name) ---------------- */

function vespaRegion(objName: string, zCenter: number): string {
  const n = objName.toLowerCase();
  if (n.includes("front_tire") || n.includes("vespa_tire")) return zCenter > 0 ? "front_wheel" : "rear_wheel";
  if (n.includes("jok_") || n.includes("seat")) return "seat";
  if (n.includes("mirror")) return "mirrors";
  if (n.includes("shockbreaker")) return "rear_shock";
  if (n.includes("exhaust")) return "muffler";
  if (n.includes("engine_back")) return "cvt_case";
  if (n.includes("lamp")) return "headlamp";
  return "body_panels";
}

/**
 * The Vespa's diffuse atlas is flat greys (a game-style texture). Repaint the
 * mid/dark grey body islands in the chosen paint colour, keeping their relative
 * shading; light pieces (trim, badges, white parts) stay as they are.
 */
async function paintedAtlas(url: string, paint: string, signal?: AbortSignal): Promise<THREE.Texture> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Could not download a texture (${res.status}).`);
  const bmp = await createImageBitmap(await res.blob());
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bmp, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const c = new THREE.Color(paint); // sRGB components 0..1
  const pr = c.r * 255, pg = c.g * 255, pb = c.b * 255;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const lum = (r + g + b) / 765;
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    if (lum > 0.12 && lum < 0.34 && spread < 28) {
      const k = Math.min(1.12, lum / 0.235);
      d[i] = Math.min(255, pr * k);
      d[i + 1] = Math.min(255, pg * k);
      d[i + 2] = Math.min(255, pb * k);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * The OBJ's `usemtl` groups carry the original V-Ray material names. The MTL
 * itself is black and untextured, so the materials are rebuilt here as PBR:
 * paint gets the repainted atlas and a clearcoat, bright metal and chrome get
 * real metalness, tyres and the seat stay rough. Assigning by material name is
 * what keeps the seat, mirrors and engine from being painted like the body.
 */
type VespaMaterialSpec = {
  map?: "body" | "bodyPlain" | "tires" | "acc" | "engine";
  color?: string;
  metalness: number;
  roughness: number;
  clearcoat?: number;
  doubleSide?: boolean;
};

const VESPA_MATERIALS: Record<string, VespaMaterialSpec> = {
  // Paint takes its colour from the repainted atlas, so it stays white here.
  VRayMtl2SG: { map: "body", metalness: 0.05, roughness: 0.24, clearcoat: 1, doubleSide: true },
  VRayMtl9SG: { map: "bodyPlain", color: "#fff4dc", metalness: 0.0, roughness: 0.38, clearcoat: 0.5, doubleSide: true },
  // The atlases are grey game textures; these tints are what make chrome read as
  // chrome and the seat read as black vinyl rather than grey plastic.
  VRayMtl11SG: { map: "bodyPlain", color: "#c9cdca", metalness: 1.0, roughness: 0.16 },
  VRayMtl8SG: { map: "engine", color: "#9ea09d", metalness: 0.92, roughness: 0.3 },
  VRayMtl5SG: { map: "engine", color: "#686c6b", metalness: 0.78, roughness: 0.44 },
  VRayMtl3SG: { map: "acc", color: "#9a9d98", metalness: 0.55, roughness: 0.45 },
  VRayMtl10SG: { map: "acc", color: "#787b77", metalness: 0.6, roughness: 0.5 },
  VRayMtl4SG: { map: "tires", color: "#4c4f4d", metalness: 0.0, roughness: 0.9 },
  VRayMtl6SG: { map: "tires", color: "#26282a", metalness: 0.0, roughness: 0.82 },
  VRayMtl7SG: { color: "#232524", metalness: 0.2, roughness: 0.5 },
};

export async function loadVespaObj(url: string, signal?: AbortSignal, paint = "#7fc4ae"): Promise<BuiltModel> {
  const base = url.replace(/[^/]+$/, "");
  const [objRes, mtlRes] = await Promise.all([
    fetch(url, { signal }),
    fetch(`${base}Vespa.mtl`, { signal }).catch(() => null),
  ]);
  if (!objRes.ok) throw new Error(`Could not download the OBJ (${objRes.status}).`);

  // The MTL is only used for its material names; nothing in it is renderable.
  const loader = new OBJLoader();
  if (mtlRes?.ok) {
    try {
      const materials = new MTLLoader().parse(await mtlRes.text(), base);
      materials.preload(); // builds the name → material map OBJLoader looks up
      loader.setMaterials(materials);
    } catch (e) {
      // Fall back to the default materials; regions still work.
      console.warn("vespa:mtl", e);
    }
  }
  let obj: THREE.Group;
  try {
    obj = loader.parse(await objRes.text());
  } catch (e) {
    throw new Error(`vespa:parse ${(e as Error).message}`);
  }

  const textureLoader = new THREE.TextureLoader();
  const load = (file: string, srgb = true) => {
    const t = textureLoader.load(base + "Texture/" + file);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const body = await paintedAtlas(base + "Texture/Base_di.png", paint, signal);
  const bodyPlain = load("Base_di.png");
  const bump = load("Base_bp.png", false);
  const maps = { body, bodyPlain, tires: load("Tire_di.png"), acc: load("acc_Front_di.png"), engine: load("engine_back_di.png") };

  const cache = new Map<string, THREE.MeshPhysicalMaterial>();
  const materialFor = (materialName: string) => {
    const cached = cache.get(materialName);
    if (cached) return cached;
    const spec = VESPA_MATERIALS[materialName] ?? VESPA_MATERIALS.VRayMtl3SG;
    const usesPaint = spec.map === "body" || spec.map === "bodyPlain";
    const material = new THREE.MeshPhysicalMaterial({
      map: spec.map ? maps[spec.map] : null,
      color: new THREE.Color(spec.color ?? "#ffffff"),
      metalness: spec.metalness,
      roughness: spec.roughness,
      clearcoat: spec.clearcoat ?? 0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.25,
      side: spec.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (usesPaint) {
      material.bumpMap = bump;
      material.bumpScale = 0.25;
    }
    cache.set(materialName, material);
    return material;
  };

  const groups = new Map<string, THREE.Group>();
  const root = new THREE.Group();
  // Collect first: reparenting while traversing leaves holes in the child list.
  const meshes: THREE.Mesh[] = [];
  obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  for (const mesh of meshes) {
    // The source has hard normals on curved panels; smooth them, keeping edges sharper than 42°.
    mesh.geometry = toCreasedNormals(mesh.geometry, THREE.MathUtils.degToRad(42));
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!;
    const name = vespaRegion(mesh.name, (box.min.z + box.max.z) / 2);
    const source = (mesh.material as THREE.Material | undefined)?.name ?? "";
    if (name === "headlamp" && source === "VRayMtl7SG") {
      mesh.material = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#1f262b"),
        metalness: 0.15,
        roughness: 0.06,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        envMapIntensity: 2.0,
      });
    } else {
      mesh.material = materialFor(source);
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    let group = groups.get(name);
    if (!group) { group = new THREE.Group(); group.name = name; groups.set(name, group); root.add(group); }
    group.add(mesh);
  }
  root.rotation.y = Math.PI / 2; // the source OBJ has its length along z
  return finalizeModel(normalise(root, 2.0));
}

/* ---------------- Your own GLB ---------------- */

export async function loadGlbFile(file: File): Promise<BuiltModel> {
  const buf = await file.arrayBuffer();
  const gltf = await new GLTFLoader().parseAsync(buf, "");
  const scene = gltf.scene;
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  if (size.z > size.x) scene.rotation.y = Math.PI / 2; // turn it side-on
  enhanceMaterials(scene);
  const holder = new THREE.Group();
  holder.add(scene);
  return finalizeModel(normalise(holder, 2.0));
}

/** Load a catalogue asset. OBJ support is currently specific to the Vespa's file layout. */
export function loadAsset(asset: Vehicle3DAsset, signal?: AbortSignal): Promise<BuiltModel> {
  const run = asset.kind === "glb" ? loadGlbUrl(asset.url, signal) : loadVespaObj(asset.url, signal, asset.tint);
  return run.catch((e) => {
    // Aborts are normal when the rider leaves the page mid-load; log the rest.
    if ((e as Error)?.name !== "AbortError") console.error("pangre:loadAsset", asset.id, e);
    throw e;
  });
}
