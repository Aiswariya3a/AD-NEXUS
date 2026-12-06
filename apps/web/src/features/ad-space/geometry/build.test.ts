import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildScene, labelPoint, openingsOnWall, pointInPolygon, splitByOpenings, wallLayers } from "./build";
import type { Opening, Wall } from "./types";
import { GeometryError, validateGeometry } from "./validate";

const GEOMETRY_PATH = resolve(__dirname, "../../../../../../assets/geometry/ad-space.geometry.json");
const geometry = validateGeometry(JSON.parse(readFileSync(GEOMETRY_PATH, "utf-8")));

const wall = (over: Partial<Wall> = {}): Wall => ({
  id: "w",
  a: [0, 0],
  b: [100, 0],
  heightClass: "full",
  construction: "solid",
  ...over,
});

describe("validateGeometry", () => {
  it("accepts the final AD Space geometry", () => {
    expect(geometry.spaces.length).toBeGreaterThan(0);
  });

  it("rejects a file without calibration instead of guessing a scale", () => {
    const broken = { ...geometry, calibration: {} };
    expect(() => validateGeometry(broken)).toThrow(GeometryError);
  });

  it("rejects duplicate space ids", () => {
    const broken = { ...geometry, spaces: [geometry.spaces[0], geometry.spaces[0]] };
    expect(() => validateGeometry(broken)).toThrow(/Duplicate space id/);
  });
});

describe("wall make-up", () => {
  it("uses the file's heights per construction", () => {
    expect(wallLayers(wall({ construction: "glazedClear" }), 2.44, 1.17, 0.85)).toEqual([
      { material: "wallBase", y0: 0, y1: 0.85 },
      { material: "glassClear", y0: 0.85, y1: 2.44 },
    ]);
    expect(wallLayers(wall({ construction: "glazedStriped" }), 2.44, 1.17, 0.85)).toEqual([
      { material: "wallBase", y0: 0, y1: 0.85 },
      { material: "glassStriped", y0: 0.85, y1: 2.44 },
    ]);
    expect(wallLayers(wall({ construction: "hubPanel" }), 2.44, 1.17, 0.85)).toEqual([
      { material: "hubPanel", y0: 0, y1: 1.17 },
    ]);
  });

  it("returns null for an unknown construction (reported, not invented)", () => {
    expect(wallLayers(wall({ construction: "mystery" }), 2.44, 1.17, 0.85)).toBeNull();
  });
});

describe("openings cut their host wall", () => {
  const door: Opening = { id: "D", kind: "door", a: [40, 0], b: [60, 0] };
  const elsewhere: Opening = { id: "X", kind: "door", a: [40, 30], b: [60, 30] };

  it("finds only collinear openings", () => {
    const cuts = openingsOnWall(wall(), [door, elsewhere]);
    expect(cuts.map((c) => c.opening.id)).toEqual(["D"]);
    expect(cuts[0].from).toBeCloseTo(40);
    expect(cuts[0].to).toBeCloseTo(60);
  });

  it("splits the wall into solid, opening, solid", () => {
    const pieces = splitByOpenings(100, openingsOnWall(wall(), [door]));
    expect(pieces.map((p) => [Math.round(p.from), Math.round(p.to), p.opening?.id ?? null])).toEqual([
      [0, 40, null],
      [40, 60, "D"],
      [60, 100, null],
    ]);
  });

  it("works on reversed walls", () => {
    const cuts = openingsOnWall(wall({ a: [100, 0], b: [0, 0] }), [door]);
    expect(cuts[0].from).toBeCloseTo(40);
    expect(cuts[0].to).toBeCloseTo(60);
  });
});

describe("label points", () => {
  it("stay inside an L-shaped space", () => {
    const L: [number, number][] = [
      [0, 0],
      [100, 0],
      [100, 10],
      [10, 10],
      [10, 100],
      [0, 100],
    ];
    expect(pointInPolygon(labelPoint(L), L)).toBe(true);
  });
});

describe("buildScene on the final geometry", () => {
  const scene = buildScene(geometry);

  it("places every wall, fixture and device it is given", () => {
    expect(scene.skipped).toEqual([]);
  });

  it("has a floor for every space, sized from the calibration", () => {
    expect(scene.floors).toHaveLength(geometry.spaces.length);
    const width = scene.bounds.maxX - scene.bounds.minX;
    const depth = scene.bounds.maxZ - scene.bounds.minZ;
    expect(width).toBeCloseTo(geometry.extentsM!.northSouth, 0);
    expect(depth).toBeCloseTo(geometry.extentsM!.eastWest, 0);
  });

  it("keeps every box within the ceiling height", () => {
    for (const b of scene.boxes) expect(b.center[1] + b.size[1] / 2).toBeLessThanOrEqual(scene.ceilingM + 1e-9);
  });

  it("marks every door, including D13, which sits between glass panes rather than in a wall", () => {
    const d13 = geometry.openings.find((o) => o.id === "D13")!;
    expect(geometry.walls.filter((w) => openingsOnWall(w, [d13]).length > 0)).toHaveLength(0);
    const markers = scene.boxes.filter((b) => b.material === "doorMarker");
    expect(markers).toHaveLength(geometry.openings.filter((o) => o.kind !== "window").length);
  });

  it("glazes every window from the sill to the ceiling", () => {
    const sill = geometry.heightClassesM.glazingSill;
    const glassFromSill = scene.boxes.filter(
      (b) => b.material === "glassClear" && Math.abs(b.center[1] - b.size[1] / 2 - sill) < 1e-9,
    );
    expect(glassFromSill.length).toBeGreaterThanOrEqual(geometry.openings.filter((o) => o.kind === "window").length);
  });

  it("draws hub tables from their curved outlines", () => {
    const outlines = geometry.fixtures.flatMap((f) => f.topPolygons ?? []);
    const curvedHub = geometry.fixtures.filter((f) => f.kind === "hubTable" && (f.topPolygons ?? []).some((p) => p.outer.length > 40));
    expect(curvedHub.length).toBeGreaterThan(10);
    expect(scene.prisms.filter((p) => p.material === "table")).toHaveLength(outlines.length + 1); // + conference table
  });

  it("puts tabletops at the file's table height", () => {
    const tops = scene.prisms.filter((p) => p.material === "table");
    expect(tops.length).toBeGreaterThan(0);
    for (const t of tops) expect(t.y1).toBeCloseTo(geometry.heightClassesM.tableTop);
  });

  it("mounts displays at their recorded heights", () => {
    const displays = scene.boxes.filter((b) => b.material === "display");
    expect(displays).toHaveLength(geometry.devices.filter((d) => d.kind === "wallDisplay").length);
    const tops = displays.map((b) => +(b.center[1] + b.size[1] / 2).toFixed(2)).sort();
    expect(tops).toEqual([1.69, 1.69, 2.39, 2.39, 2.39]);
  });
});
