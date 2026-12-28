import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { resolveMeshName } from "@/features/explorer/meshMap";
import { getComponent } from "@/domain/components";

/**
 * Reports how a candidate 3D model lines up with pangre's part names, so a new
 * mesh can be added in one pass: which parts become clickable, which meshes are
 * unrecognised, how heavy the file is, and roughly how big the bike is.
 *
 *   MODEL_PATH=~/Downloads/classic350.glb pnpm model:check
 *
 * Reads the GLB container's JSON chunk directly, so textured models work here
 * too (three's GLTFLoader needs a browser to decode images). Skips when unset.
 */

const MODEL_PATH = process.env.MODEL_PATH;

/** Names of the nodes that carry geometry, from a GLB's JSON chunk. */
function glbNodeNames(buf: Buffer) {
  if (buf.subarray(0, 4).toString("latin1") !== "glTF") throw new Error("Not a binary glTF (.glb)");
  const jsonLength = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLength).toString("utf8")) as {
    nodes?: { name?: string; mesh?: number }[];
    meshes?: { primitives: { indices?: number; attributes: { POSITION: number } }[] }[];
    accessors?: { count: number; min?: number[]; max?: number[] }[];
    materials?: unknown[];
    images?: unknown[];
  };
  const nodes = (json.nodes ?? []).filter((n) => n.mesh !== undefined);
  let triangles = 0;
  let extent: number[] | null = null;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const mesh of json.meshes ?? []) {
    for (const primitive of mesh.primitives) {
      const index = json.accessors?.[primitive.indices ?? -1];
      const position = json.accessors?.[primitive.attributes.POSITION];
      if (position) triangles += (index?.count ?? position.count) / 3;
      if (position?.min && position?.max) {
        for (let axis = 0; axis < 3; axis += 1) {
          min[axis] = Math.min(min[axis], position.min[axis]);
          max[axis] = Math.max(max[axis], position.max[axis]);
        }
      }
    }
  }
  if (min[0] !== Infinity) extent = max.map((value, axis) => +(value - min[axis]).toFixed(2));
  return {
    names: nodes.map((n) => n.name ?? "(unnamed)"),
    triangles: Math.round(triangles),
    materials: json.materials?.length ?? 0,
    images: json.images?.length ?? 0,
    extent,
  };
}

/** Object or group names from a Wavefront OBJ. */
function objNodeNames(text: string) {
  return text
    .split("\n")
    .filter((line) => /^(o|g)\s/.test(line))
    .map((line) => line.replace(/^(o|g)\s+/, "").trim());
}

describe.skipIf(!MODEL_PATH)("model contract", () => {
  it("reports which parts of the candidate model pangre can highlight", () => {
    const path = MODEL_PATH!;
    const raw = readFileSync(path);
    const isGlb = raw.subarray(0, 4).toString("latin1") === "glTF";
    const model = isGlb
      ? glbNodeNames(raw)
      : { names: objNodeNames(raw.toString("utf8")), triangles: 0, materials: 0, images: 0, extent: null };

    const mapped = new Map<string, string[]>();
    const unmatched: string[] = [];
    for (const name of model.names) {
      const id = resolveMeshName(name);
      if (id && getComponent(id)) mapped.set(id, [...(mapped.get(id) ?? []), name]);
      else unmatched.push(name);
    }

    const lines = [
      "",
      `Model: ${basename(path)}`,
      `  meshes ${model.names.length} · triangles ${model.triangles || "?"} · materials ${model.materials} · textures ${model.images}`,
      `  extent  ${model.extent ? `${model.extent.join(" × ")} (model units, unscaled)` : "unknown"}`,
      `  parts   ${mapped.size} mapped of ${model.names.length} meshes`,
      ...(mapped.size
        ? [...mapped.entries()].map(([id, names]) => `    ${id.padEnd(20)} ← ${names.join(", ")}`)
        : ["    nothing mapped yet: rename meshes per STANDARD_MESH_MAP"]),
      ...(unmatched.length ? [`  unmapped: ${unmatched.join(", ")}`] : []),
      "",
    ];
    console.log(lines.join("\n"));

    expect(model.names.length, "the model has no named meshes").toBeGreaterThan(0);
  });
});
