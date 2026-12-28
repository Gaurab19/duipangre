"use client";

import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { CameraControls, Environment, Lightformer } from "@react-three/drei";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import type { BuiltModel } from "./model";

export type ViewName = "three-quarter" | "right" | "left" | "front" | "rear" | "top";
export type CameraCommand =
  | { kind: "focus"; id: string; n: number }
  | { kind: "view"; view: ViewName; n: number };

export interface Hotspot {
  id: string;
  label: string;
  index: number;
  position: THREE.Vector3;
  normal: THREE.Vector3;
}

interface SceneProps {
  model: BuiltModel | null;
  exploded: boolean;
  autoRotate: boolean;
  hotspots: Hotspot[];
  showHotspots: boolean;
  selected: string | null;
  preferInternal: boolean;
  command: CameraCommand | null;
  onHover: (id: string | null, x: number, y: number) => void;
  onSelect: (id: string | null) => void;
  onUserInteract: () => void;
  interactive?: boolean;
  /** Pixels on the right covered by a panel; the scene is re-centred in the space left of it. */
  insetRight?: number;
  /** Pixels on the left covered by content (e.g. a hero headline); the scene shifts right. */
  insetLeft?: number;
  /** Lower-cost rendering for phones and background canvases. */
  lite?: boolean;
}

export default function Scene(props: SceneProps) {
  // Hotspots are plain DOM buttons over the canvas, positioned every frame by projecting their 3D anchor.
  // (drei <Html> mounts one React root per label; unmounting many at once raced React's commit.)
  const hotspotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const showHotspots = !!props.model && props.showHotspots && !props.exploded && props.interactive !== false;
  return (
    <div className="absolute inset-0">
      <Canvas
        dpr={[1, 2]}
        shadows="soft"
        camera={{ fov: 32, position: [3.4, 1.4, 3.6], near: 0.05, far: 60 }}
        gl={{ antialias: true, preserveDrawingBuffer: true, toneMappingExposure: 1.08 }}
        onPointerMissed={(e) => props.interactive !== false && e.type === "click" && props.onSelect(null)}
      >
        <color attach="background" args={[STAGE_BG]} />
        <fog attach="fog" args={[STAGE_BG, 6, 14]} />
        <Studio lite={props.lite} />
        <Floor />
        <ViewOffset insetRight={props.insetRight ?? 0} insetLeft={props.insetLeft ?? 0} />
        {props.model && <ModelView {...props} model={props.model} />}
        <HotspotProjector hotspots={props.hotspots} refs={hotspotRefs} show={showHotspots} />
        <CameraRig model={props.model} command={props.command} autoRotate={props.autoRotate} onUserInteract={props.onUserInteract} />
      </Canvas>
      {props.interactive !== false && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {props.hotspots.map((h, i) => (
            <button
              key={h.id}
              ref={(el) => { hotspotRefs.current[i] = el; }}
              type="button"
              tabIndex={showHotspots ? 0 : -1}
              onClick={() => props.onSelect(h.id)}
              className={`hotspot absolute left-0 top-0 ${props.selected === h.id ? "hotspot-on" : ""}`}
              style={{ opacity: 0, pointerEvents: "none" }}
              aria-label={h.label}
            >
              <span aria-hidden="true">+</span>
              <em>{h.label}</em>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * A soft photo studio built from light formers, so no HDR file needs downloading.
 * The key light casts a real shadow map onto the floor.
 */
function Studio({ lite }: { lite?: boolean }) {
  const size = lite ? 1024 : 2048;
  return (
    <>
      <hemisphereLight args={["#ffffff", "#cfc9bd", 0.5]} />
      <directionalLight
        position={[1.8, 6.2, 2.8]}
        intensity={1.35}
        color="#fffbf4"
        castShadow
        shadow-mapSize={[size, size]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.015}
        shadow-radius={5}
        shadow-camera-left={-2.5}
        shadow-camera-right={2.5}
        shadow-camera-top={2.5}
        shadow-camera-bottom={-2.5}
        shadow-camera-near={1}
        shadow-camera-far={12}
      />
      <directionalLight position={[-3.8, 3.2, -3.2]} intensity={0.62} color="#eef3ff" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.6} color="#fffdf9" position={[0, 5.2, 0]} rotation-x={Math.PI / 2} scale={[9, 3.5, 1]} />
        <Lightformer form="rect" intensity={2.1} color="#ffffff" position={[0, 3.6, 5.2]} rotation-x={-0.45} scale={[8, 0.9, 1]} />
        <Lightformer form="rect" intensity={1.7} color="#fff6e8" position={[-5.2, 1.6, 1.2]} rotation-y={Math.PI / 2} scale={[6.5, 1.6, 1]} />
        <Lightformer form="rect" intensity={1.65} color="#f3f7ff" position={[5.2, 1.6, -1]} rotation-y={-Math.PI / 2} scale={[6.5, 1.6, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffffff" position={[0, 1.1, -5.8]} rotation-y={Math.PI} scale={[8, 1.4, 1]} />
        <Lightformer form="rect" intensity={0.22} color="#3b3933" position={[0, -2.5, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} />
      </Environment>
    </>
  );
}

/** Matches --color-stage in globals.css. */
export const STAGE_BG = "#ebeae5";

/**
 * A seamless studio floor (a "cyclorama"): a soft contact-shadow oval under the
 * tyres plus a real shadow-map plane over the matching stage background.
 */
function Floor() {
  const contactTex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
      grad.addColorStop(0, "rgba(22, 21, 18, 0.34)");
      grad.addColorStop(0.42, "rgba(22, 21, 18, 0.14)");
      grad.addColorStop(0.75, "rgba(22, 21, 18, 0.03)");
      grad.addColorStop(1, "rgba(22, 21, 18, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => contactTex.dispose(), [contactTex]);

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0]} scale={[2.6, 1.15, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={contactTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <shadowMaterial transparent opacity={0.28} color="#22201c" />
      </mesh>
    </>
  );
}

/**
 * Shift the projection centre so the model sits in the middle of the visible
 * area when a side panel covers part of the canvas (camera.setViewOffset).
 */
function ViewOffset({ insetRight, insetLeft }: { insetRight: number; insetLeft: number }) {
  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera;
    // Render a sub-window of a wider virtual image so the projection centre sits
    // in the middle of the area not covered by panels: shift = (left - right) / 2.
    const L = Math.min(insetLeft, size.width * 0.4);
    const R = Math.min(insetRight, size.width * 0.4);
    const shift = (L - R) / 2;
    const d = Math.round(Math.abs(shift) * 2);
    const x = shift < 0 ? d : 0;
    const wantAspect = (size.width + d) / size.height;
    cam.userData.visibleAspect = Math.max(size.width - L - R, size.width * 0.3) / size.height;
    const cur = cam.view?.enabled ? `${cam.view.fullWidth}:${cam.view.offsetX}` : "0:0";
    const want = d ? `${size.width + d}:${x}` : "0:0";
    if (cur === want && Math.abs(cam.aspect - wantAspect) < 1e-6) return;
    if (d > 0) cam.setViewOffset(size.width + d, size.height, x, 0, size.width, size.height);
    else cam.clearViewOffset();
    cam.aspect = wantAspect;
    cam.updateProjectionMatrix();
  });
  return null;
}

function componentAt(e: ThreeEvent<PointerEvent | MouseEvent>, preferInternal: boolean): string | null {
  const isShown = (o: THREE.Object3D | null) => {
    for (let n = o; n; n = n.parent) if (!n.visible) return false;
    return true;
  };
  const hits = e.intersections.filter((h) => isShown(h.object) && h.object.userData.componentId);
  if (!hits.length) return null;
  if (preferInternal) {
    const opaque = hits.find((h) => {
      const m = (h.object as THREE.Mesh).material as THREE.Material;
      return !m.transparent || m.opacity > 0.5;
    });
    if (opaque) return opaque.object.userData.componentId;
  }
  return hits[0].object.userData.componentId ?? null;
}

function ModelView({ model, exploded, onHover, onSelect, preferInternal, interactive }: SceneProps & { model: BuiltModel }) {
  const amount = useRef(0);
  const nodes = useMemo(() => [...model.parts.values()].flat(), [model]);

  useFrame((_, dt) => {
    const target = exploded ? 1 : 0;
    const next = THREE.MathUtils.damp(amount.current, target, 6, dt);
    if (Math.abs(next - amount.current) < 1e-5 && next === target) return;
    amount.current = Math.abs(next - target) < 1e-3 ? target : next;
    for (const n of nodes) {
      const base = n.userData.basePosition as THREE.Vector3 | undefined;
      const off = n.userData.explode as THREE.Vector3 | undefined;
      if (base && off) n.position.copy(base).addScaledVector(off, amount.current);
    }
  });

  if (interactive === false) return <primitive object={model.root} />;
  return (
    <primitive
      object={model.root}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        onHover(componentAt(e, preferInternal), e.nativeEvent.clientX, e.nativeEvent.clientY);
      }}
      onPointerOut={() => onHover(null, 0, 0)}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (e.delta > 6) return; // it was a drag, not a click
        onSelect(componentAt(e, preferInternal));
      }}
    />
  );
}

function HotspotProjector({ hotspots, refs, show }: { hotspots: Hotspot[]; refs: RefObject<(HTMLButtonElement | null)[]>; show: boolean }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  const d = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    hotspots.forEach((h, i) => {
      const el = refs.current[i];
      if (!el) return;
      const facing = d.copy(camera.position).sub(h.position).normalize().dot(h.normal) > 0.05;
      v.copy(h.position).project(camera);
      const visible = show && facing && v.z < 1;
      // The number badge (24px) is centred on the anchor; the label hangs to its right.
      el.style.transform = `translate(${(v.x * 0.5 + 0.5) * size.width - 12}px, ${(-v.y * 0.5 + 0.5) * size.height - 12}px)`;
      el.style.opacity = visible ? "1" : "0";
      el.style.pointerEvents = visible ? "auto" : "none";
    });
  });
  return null;
}

const VIEW_DIR: Record<ViewName, [number, number, number]> = {
  "three-quarter": [0.85, 0.32, 1],
  right: [0.0001, 0.12, 1],
  left: [0.0001, 0.12, -1],
  front: [1, 0.18, 0.0001],
  rear: [-1, 0.2, 0.0001],
  top: [0.0001, 1, 0.0001],
};

function CameraRig({ model, command, autoRotate, onUserInteract }: { model: BuiltModel | null; command: CameraCommand | null; autoRotate: boolean; onUserInteract: () => void }) {
  const ref = useRef<CameraControls>(null);

  const frame = (dir: [number, number, number], target?: THREE.Box3, tight = false) => {
    const cc = ref.current;
    if (!cc || !model) return;
    const box = target ?? new THREE.Box3().setFromObject(model.root);
    const c = box.getCenter(new THREE.Vector3());
    const r = box.getBoundingSphere(new THREE.Sphere()).radius;
    const cam = cc.camera as THREE.PerspectiveCamera;
    const vHalf = THREE.MathUtils.degToRad(cam.fov / 2);
    const hHalf = Math.atan(Math.tan(vHalf) * ((cam.userData.visibleAspect as number | undefined) ?? cam.aspect));
    const dist = Math.max((r / Math.sin(Math.min(vHalf, hHalf))) * (tight ? 1.5 : 1.0), tight ? 0.7 : 1.5);
    const d = new THREE.Vector3(...dir).normalize().multiplyScalar(dist);
    cc.setLookAt(c.x + d.x, c.y + d.y, c.z + d.z, c.x, c.y, c.z, true);
  };

  // Initial framing whenever a new model arrives.
  useEffect(() => {
    if (model) frame(VIEW_DIR["three-quarter"]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model]);

  useEffect(() => {
    if (!command || !model) return;
    if (command.kind === "view") return frame(VIEW_DIR[command.view]);
    const nodes = model.parts.get(command.id);
    if (!nodes?.length) return;
    const box = new THREE.Box3();
    nodes.forEach((n) => box.expandByObject(n));
    const c = box.getCenter(new THREE.Vector3());
    const side = Math.abs(c.z) > 0.04 ? Math.sign(c.z) : 1;
    frame([0.45, 0.35, side], box, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command]);

  useFrame((_, dt) => {
    if (autoRotate && ref.current) ref.current.azimuthAngle += dt * 0.22;
  });

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={0.4}
      maxDistance={9}
      maxPolarAngle={Math.PI / 2 - 0.02}
      smoothTime={0.45}
      onStart={onUserInteract}
    />
  );
}
