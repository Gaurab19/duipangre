import * as THREE from "three";
import { resolveMeshName } from "./meshMap";

export interface BuiltModel {
  root: THREE.Group;
  /** componentId -> the part groups that represent it. */
  parts: Map<string, THREE.Object3D[]>;
  /** Nodes we could not map to a component (shown, but not selectable). */
  unmapped: number;
  /** Component IDs that are hidden inside the engine (shown in x-ray / when selected). */
  internal: Set<string>;
}

interface OrigState {
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
  emissive?: THREE.Color;
  emissiveIntensity?: number;
}

/**
 * Turn a raw scene into an explorable model:
 * tag each selectable node with its component ID via the mesh map,
 * remember original material state, and compute exploded-view offsets.
 */
export function finalizeModel(root: THREE.Group): BuiltModel {
  const parts = new Map<string, THREE.Object3D[]>();
  const internal = new Set<string>();
  let unmapped = 0;

  const tag = (node: THREE.Object3D, componentId: string) => {
    node.userData.componentId = componentId;
    node.traverse((o) => (o.userData.componentId = componentId));
    const list = parts.get(componentId) ?? [];
    list.push(node);
    parts.set(componentId, list);
    if (node.userData.internal) internal.add(componentId);
  };

  const visit = (node: THREE.Object3D) => {
    const id = node.name ? resolveMeshName(node.name) : undefined;
    if (id) return tag(node, id);
    if (node.children.length) node.children.forEach(visit);
    else if ((node as THREE.Mesh).isMesh) unmapped++;
  };
  root.children.forEach(visit);

  // Remember original material state for highlight / x-ray resets.
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    m.userData.orig = mats.map((mat): OrigState => {
      const s = mat as THREE.MeshStandardMaterial;
      return {
        opacity: s.opacity,
        transparent: s.transparent,
        depthWrite: s.depthWrite,
        emissive: s.emissive?.clone(),
        emissiveIntensity: s.emissiveIntensity,
      };
    });
  });

  // Exploded view: push each part away from the model centre, more sideways than vertically.
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const scale = Math.max(size.x, size.y, size.z);
  for (const nodes of parts.values()) {
    for (const node of nodes) {
      const c = new THREE.Box3().setFromObject(node).getCenter(new THREE.Vector3());
      const d = c.sub(center);
      const v = new THREE.Vector3(d.x * 0.9, d.y * 0.8 + 0.05, d.z * 3.2);
      if (v.lengthSq() < 1e-4) v.set(0, 0.1, 0);
      v.multiplyScalar(0.6).clampLength(0.05 * scale, 0.34 * scale);
      node.userData.explode = v;
      node.userData.basePosition = node.position.clone();
    }
  }

  return { root, parts, unmapped, internal };
}

/** Free GPU memory when a model is replaced. */
export function disposeModel(model: BuiltModel | null) {
  model?.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    mats.forEach((mat) => {
      Object.values(mat).forEach((v) => (v instanceof THREE.Texture ? v.dispose() : undefined));
      mat.dispose();
    });
  });
}

export type VisualState = {
  selected: string | null;
  hovered: string | null;
  xray: boolean;
  isolate: boolean;
  focusGhost: boolean;
  highlightColor: string;
};

/** Apply highlight / ghost / isolate state to every mesh. */
export function applyVisualState(model: BuiltModel, s: VisualState) {
  const hl = new THREE.Color(s.highlightColor);
  const hover = new THREE.Color("#ffffff");
  model.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.userData.orig) return;
    const id: string | undefined = m.userData.componentId;
    const isSel = !!id && id === s.selected;
    const isHover = !!id && id === s.hovered && !isSel;
    const isInternal = !!id && model.internal.has(id);

    m.visible = !(s.isolate && s.selected && !isSel) && (!isInternal || s.xray || isSel);
    const ghost = !isSel && (s.xray || (s.focusGhost && !!s.selected));
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    mats.forEach((mat, i) => {
      const orig = (m.userData.orig as OrigState[])[i];
      const std = mat as THREE.MeshStandardMaterial;
      const transparent = ghost ? true : orig.transparent;
      if (std.transparent !== transparent) {
        std.transparent = transparent;
        std.needsUpdate = true; // only recompile when the blending mode really changes
      }
      // Faded, not vanished: a selected part must stay in the context of its bike.
      std.opacity = ghost ? (s.xray ? 0.16 : 0.45) : orig.opacity;
      std.depthWrite = ghost ? false : orig.depthWrite;
      if (std.emissive && orig.emissive) {
        if (isSel) { std.emissive.copy(hl); std.emissiveIntensity = 0.55; }
        else if (isHover) { std.emissive.copy(hover); std.emissiveIntensity = 0.18; }
        else { std.emissive.copy(orig.emissive); std.emissiveIntensity = orig.emissiveIntensity ?? 1; }
      }
    });
  });
}
