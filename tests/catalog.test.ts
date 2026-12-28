import { describe, expect, it } from "vitest";
import { BIKES, MANUFACTURERS, demoBikeSlug, getBike, hasModel } from "@/domain/catalog";
import { COMPONENTS, componentsForBike, getComponent } from "@/domain/components";
import { PROBLEMS } from "@/domain/problems";
import { STANDARD_MESH_MAP, resolveMeshName } from "@/features/explorer/meshMap";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { disposeModel, finalizeModel } from "@/features/explorer/model";

const publicPath = (url: string) => path.join(process.cwd(), "public", url);

describe("catalogue integrity", () => {
  it("has unique slugs and known brands", () => {
    expect(new Set(BIKES.map((b) => b.slug)).size).toBe(BIKES.length);
    const brands = new Set(MANUFACTURERS.map((m) => m.slug));
    for (const b of BIKES) expect(brands, b.slug).toContain(b.brand);
  });

  it("never claims specs are verified without a source", () => {
    for (const b of BIKES) if (b.specStatus === "verified") expect(b.specSource, b.slug).toBeTruthy();
  });

  it("only clears third-party assets that have a licence", () => {
    for (const b of BIKES) for (const a of b.assets) if (a.licence.clearedForPublic) expect(a.licence.licence).not.toMatch(/unknown/i);
  });

  it("maps every mesh name and problem to a real component", () => {
    for (const [mesh, id] of Object.entries(STANDARD_MESH_MAP)) expect(getComponent(id), mesh).toBeDefined();
    for (const p of PROBLEMS) for (const id of p.components ?? []) expect(getComponent(id), `${p.id}→${id}`).toBeDefined();
    expect(new Set(COMPONENTS.map((c) => c.id)).size).toBe(COMPONENTS.length);
  });
});

describe("resolveMeshName", () => {
  it("strips Blender and side suffixes", () => {
    expect(resolveMeshName("fuel_tank")).toBe("fuel-tank");
    expect(resolveMeshName("fuel_tank.001")).toBe("fuel-tank");
    expect(resolveMeshName("mirrors_left")).toBe("mirrors");
    expect(resolveMeshName("front_brake_2")).toBe(resolveMeshName("front_brake"));
    expect(resolveMeshName("front_brake")).toBeDefined();
    expect(resolveMeshName("Fuel_Tank")).toBe("fuel-tank");
    expect(resolveMeshName("random_bolt")).toBeUndefined();
  });
});

describe("catalogue shape", () => {
  it("gives every bike four headline figures in the same order", () => {
    const labels = ["Power", "Torque", "Kerb weight", "Tank"];
    for (const b of BIKES) {
      expect(b.quick.map((q) => q.label), b.slug).toEqual(labels);
      for (const row of b.quick) expect(row.value.trim(), `${b.slug}:${row.label}`).not.toBe("");
      expect(b.specs.length, b.slug).toBeGreaterThan(0);
    }
  });

  it("has at least one 3D-ready bike per drivetrain and valid posters where modelled", () => {
    expect(BIKES.length).toBeGreaterThan(10);
    expect(BIKES.some((b) => hasModel(b) && b.type === "motorcycle")).toBe(true);
    expect(BIKES.some((b) => hasModel(b) && b.type === "scooter")).toBe(true);
    for (const b of BIKES) {
      if (hasModel(b)) expect(b.poster, b.slug).toBeTruthy();
      else expect(b.poster, b.slug).toBeUndefined();
    }
  });

  it("opens the parts guide on a bike that has a mesh", () => {
    for (const type of ["motorcycle", "scooter"] as const) {
      expect(hasModel(getBike(demoBikeSlug(type))!), type).toBe(true);
    }
  });

  it("only declares posters for bikes that have a model", () => {
    for (const b of BIKES) if (b.poster) expect(hasModel(b), b.slug).toBe(true);
  });

  it("labels every bike with how its engine is cooled", () => {
    for (const b of BIKES) expect(["air", "oil", "liquid"], b.slug).toContain(b.cooling);
  });

  it("only offers cooling parts the engine actually has", () => {
    const ids = (slug: string) => componentsForBike(getBike(slug)!).map((c) => c.id);

    const vespa = ids("vespa-vxl-125"); // air-cooled
    expect(vespa).not.toContain("radiator");
    expect(vespa).not.toContain("oil-cooler");

    const duke = ids("ktm-1290-super-duke-r"); // liquid-cooled
    expect(duke).toContain("radiator");
    expect(duke).not.toContain("oil-cooler");

    const classic = ids("royal-enfield-classic-350"); // air-oil cooled
    expect(classic).toContain("oil-cooler");
    expect(classic).not.toContain("radiator");

    const xpulse = ids("hero-xpulse-200-4v"); // oil-cooled
    expect(xpulse).toContain("oil-cooler");
    expect(xpulse).not.toContain("radiator");
  });
});

describe("3D assets", () => {
  /**
   * Part IDs a GLB yields, walking its nodes the way finalizeModel does: a node whose
   * name maps to a part is that part; otherwise look at its children. Reads the JSON
   * chunk directly, so no image decoding is needed.
   */
  const glbParts = (file: string) => {
    const buf = readFileSync(file);
    const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString("utf8"));
    const ids: string[] = [];
    const unmapped: string[] = [];
    const visit = (i: number) => {
      const node = json.nodes[i];
      const id = node.name ? resolveMeshName(node.name) : undefined;
      if (id) return void ids.push(id);
      if (node.children?.length) node.children.forEach(visit);
      else if (node.mesh !== undefined) unmapped.push(node.name ?? `#${i}`);
    };
    (json.scenes[0].nodes as number[]).forEach(visit);
    return { ids, unmapped };
  };

  it.each(BIKES.flatMap((b) => b.assets.filter((a) => a.kind === "glb").map((a) => [b.slug, a.url, b.type] as const)))(
    "%s is split into real parts for its vehicle type",
    (_slug, url, type) => {
      const { ids, unmapped } = glbParts(publicPath(url));
      expect(unmapped, "every mesh maps to a part").toHaveLength(0);
      const unique = new Set(ids);
      // A one-node model can't be explored: insist on the parts a rider actually asks about.
      expect(unique.size).toBeGreaterThanOrEqual(15);
      // The supplied Duke scan has no headlamp; the open models are split by our script, which must find one.
      const core = ["front-wheel", "rear-wheel", "front-brake", "seat", "muffler"];
      if (url.startsWith("/models/open/")) core.push("headlamp", "taillamp");
      for (const id of core) expect([...unique], id).toContain(id);
      for (const id of unique) {
        const only = getComponent(id)?.only;
        expect(!only || only === type, `${id} is only for ${only}`).toBe(true);
      }
    },
  );

  it("every declared model file and poster exists", () => {
    for (const b of BIKES) {
      for (const a of b.assets) expect(existsSync(publicPath(a.url)), a.url).toBe(true);
      if (b.poster) expect(existsSync(publicPath(b.poster)), b.poster).toBe(true);
    }
  });

  it("the Duke GLB parses and its meshes map to known parts", async () => {
    const buf = readFileSync(publicPath("/models/duke/duke.glb"));
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const gltf = await new GLTFLoader().parseAsync(ab, "");
    const m = finalizeModel(gltf.scene as unknown as THREE.Group);
    const ids = [...m.parts.keys()];
    for (const core of ["frame", "front-wheel", "rear-wheel", "fuel-tank", "seat", "front-brake", "chain"]) expect(ids, core).toContain(core);
    for (const id of ids) expect(getComponent(id), id).toBeDefined();
    disposeModel(m);
  });
});
