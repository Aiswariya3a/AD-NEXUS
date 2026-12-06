import type { AdSpaceGeometry, Opening, Point, Wall } from "./types";

/**
 * Converts the AD Space geometry file into renderer-neutral primitives in metres.
 *
 * World axes: X = plan +x (North), Z = plan +y (East), Y = up. The floor is centred on the origin.
 * Everything here comes from the geometry file except the values in ASSUMPTIONS, which are labelled
 * working values for things the source material does not state.
 */

export type MaterialKey =
  | "wallSolid"
  | "wallBase"
  | "glassClear"
  | "glassFrosted"
  | "glassStriped"
  | "hubPanel"
  | "pillar"
  | "table"
  | "deskScreen"
  | "dais"
  | "rack"
  | "display"
  | "doorMarker";

/** Box whose local X runs along its length; rotated by rotY about the vertical axis. */
export interface BoxPrim {
  material: MaterialKey;
  center: [number, number, number];
  size: [number, number, number]; // length (local X), height (Y), thickness (local Z)
  rotY: number;
}

/** Vertical extrusion of a floor-plan polygon (world x, z) between two heights. */
export interface PrismPrim {
  material: MaterialKey;
  polygon: [number, number][];
  holes?: [number, number][][];
  y0: number;
  y1: number;
}

export interface FloorPrim {
  spaceId: string;
  label: string;
  kind: string;
  selectable: boolean;
  areaM2?: number;
  polygon: [number, number][];
  labelAt: [number, number];
}

export interface SceneModel {
  boxes: BoxPrim[];
  prisms: PrismPrim[];
  floors: FloorPrim[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  ceilingM: number;
  skipped: string[]; // ids of source items the builder could not place (reported, never invented)
}

/** Working values for details the source material does not give. Shown to maintainers; replace when known. */
export const ASSUMPTIONS = {
  rackHeightM: { value: 2.0, note: "network rack height not given; full-height 42U cabinet assumed" },
  windowHead: { value: "ceiling", note: "window head height not given; glazing drawn from the sill to the ceiling" },
  tableSlabM: { value: 0.03, note: "tabletop thickness is a drawing value, not measured" },
  deskScreenThicknessM: { value: 0.02, note: "privacy screen thickness is a drawing value" },
  doorLeaves: { value: "not drawn", note: "door hinge sides are mostly unknown; openings are shown without leaves" },
} as const;

type Layer = { material: MaterialKey; y0: number; y1: number };

const COLLINEAR_TOL_DU = 2.5;

export function buildScene(g: AdSpaceGeometry): SceneModel {
  const m = g.calibration.metresPerUnit;
  const H = g.heightClassesM;
  const skipped: string[] = [];

  // centre the floor on the origin, using the walls' extent
  const xs = g.walls.flatMap((w) => [w.a[0], w.b[0]]);
  const ys = g.walls.flatMap((w) => [w.a[1], w.b[1]]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const toW = (p: Point): [number, number] => [(p[0] - cx) * m, (p[1] - cy) * m];

  const boxes: BoxPrim[] = [];
  const prisms: PrismPrim[] = [];

  const segBox = (a: Point, b: Point, y0: number, y1: number, thickM: number, material: MaterialKey, extendM = 0, offsetM = 0) => {
    const [ax, az] = toW(a);
    const [bx, bz] = toW(b);
    const dx = bx - ax;
    const dz = bz - az;
    const L = Math.hypot(dx, dz);
    if (L < 1e-6 || y1 - y0 < 1e-6) return;
    const ux = dx / L;
    const uz = dz / L;
    // offset sideways (perpendicular, +left of a→b in plan) for items mounted on a wall face
    const nx = -uz;
    const nz = ux;
    boxes.push({
      material,
      center: [(ax + bx) / 2 + nx * offsetM, (y0 + y1) / 2, (az + bz) / 2 + nz * offsetM],
      size: [L + 2 * extendM, y1 - y0, thickM],
      rotY: Math.atan2(-dz, dx),
    });
  };

  // ---- walls, cut by the openings that lie on them
  for (const w of g.walls) {
    if (w.construction === "deskScreen") {
      const desk = g.fixtures.find((f) => f.kind === "benchDesk" && f.screenHeightAboveTopM);
      const hgt = desk?.screenHeightAboveTopM ?? 0;
      if (hgt > 0) segBox(w.a, w.b, H.tableTop, H.tableTop + hgt, ASSUMPTIONS.deskScreenThicknessM.value, "deskScreen");
      continue;
    }
    if (w.construction === "tableBackMarker") continue; // a drawing marker, not a built element
    const layers = wallLayers(w, H.full, H.half, H.glazingSill);
    if (!layers) {
      skipped.push(w.id);
      continue;
    }
    const t = w.thicknessM ?? g.wallThicknessM[w.construction] ?? 0.1;
    const lenDu = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const cuts = openingsOnWall(w, g.openings);
    for (const piece of splitByOpenings(lenDu, cuts)) {
      const pa = lerp(w.a, w.b, piece.from / lenDu);
      const pb = lerp(w.a, w.b, piece.to / lenDu);
      // extend only at the wall's own ends, so corners close without covering openings
      const ext = (piece.from === 0 || piece.to === lenDu) && w.heightClass !== "fixture" ? t / 2 : 0;
      const pieceLayers = piece.opening ? openingLayers(piece.opening, layers, H.full, H.glazingSill) : layers;
      for (const l of pieceLayers) segBox(pa, pb, l.y0, l.y1, t, l.material, piece.opening ? 0 : ext);
    }
  }

  // ---- door thresholds, drawn from the openings themselves (D13 sits in a gap between glass panes, not in a wall)
  for (const o of g.openings) {
    if (o.kind !== "window") segBox(o.a, o.b, 0, 0.01, 0.16, "doorMarker");
  }

  // ---- pillars
  for (const p of g.pillars) prisms.push({ material: "pillar", polygon: p.polygon.map(toW), y0: 0, y1: H.full });

  // ---- fixtures
  const slab = ASSUMPTIONS.tableSlabM.value;
  for (const f of g.fixtures) {
    if (f.topPolygons && f.topPolygons.length) {
      for (const pg of f.topPolygons) {
        prisms.push({
          material: "table",
          polygon: pg.outer.map(toW),
          holes: pg.holes.map((h) => h.map(toW)),
          y0: H.tableTop - slab,
          y1: H.tableTop,
        });
      }
    } else if (f.topRects && f.topRects.length) {
      for (const [x0, y0, x1, y1] of f.topRects) {
        const poly: Point[] = [
          [x0, y0],
          [x1, y0],
          [x1, y1],
          [x0, y1],
        ];
        prisms.push({ material: "table", polygon: poly.map(toW), y0: H.tableTop - slab, y1: H.tableTop });
      }
    } else if (f.kind === "conferenceTable" && f.outlinePolygon) {
      prisms.push({ material: "table", polygon: f.outlinePolygon.map(toW), y0: H.tableTop - slab, y1: H.tableTop });
    } else if (f.kind === "dais" && f.polygon) {
      prisms.push({ material: "dais", polygon: f.polygon.map(toW), y0: 0, y1: f.heightM ?? H.dais });
    } else if (f.kind === "networkRack" && f.polygon) {
      prisms.push({ material: "rack", polygon: f.polygon.map(toW), y0: 0, y1: ASSUMPTIONS.rackHeightM.value });
    } else if (f.kind === "hubTable" || f.kind === "sideTable" || f.kind === "benchDesk") {
      // a table piece fully covered by its neighbour piece has no own top; nothing to draw
    } else {
      skipped.push(f.id);
    }
  }

  // ---- wall displays: front face on the drawn line, body behind it towards the wall
  for (const d of g.devices) {
    if (d.kind !== "wallDisplay") continue;
    if (d.mountBottomM == null || d.mountTopM == null || !d.depthM) {
      skipped.push(d.id);
      continue;
    }
    const space = g.spaces.find((s) => s.id === d.space);
    // the display body sits on the wall side of its front line: away from the room's centre
    let side = 1;
    if (space) {
      const c = centroid(space.polygon);
      const cross = (d.b[0] - d.a[0]) * (c[1] - d.a[1]) - (d.b[1] - d.a[1]) * (c[0] - d.a[0]);
      side = cross > 0 ? -1 : 1; // +left in plan coordinates is the room side when cross > 0
    }
    segBox(d.a, d.b, d.mountBottomM, d.mountTopM, d.depthM, "display", 0, side * (d.depthM / 2));
  }

  // ---- floors (selection targets)
  const floors: FloorPrim[] = g.spaces.map((s) => ({
    spaceId: s.id,
    label: s.label,
    kind: s.kind,
    selectable: s.selectable,
    areaM2: s.areaM2,
    polygon: s.polygon.map(toW),
    labelAt: toW(labelPoint(s.polygon)),
  }));

  const allX = floors.flatMap((f) => f.polygon.map((p) => p[0]));
  const allZ = floors.flatMap((f) => f.polygon.map((p) => p[1]));
  return {
    boxes,
    prisms,
    floors,
    bounds: { minX: Math.min(...allX), maxX: Math.max(...allX), minZ: Math.min(...allZ), maxZ: Math.max(...allZ) },
    ceilingM: H.full,
    skipped,
  };
}

/** Vertical make-up of a wall by construction type (heights from the geometry file). */
export function wallLayers(w: Wall, full: number, half: number, sill: number): Layer[] | null {
  switch (w.construction) {
    case "solidExterior":
    case "solid":
      return [{ material: "wallSolid", y0: 0, y1: full }];
    case "glazedClear":
      return [
        { material: "wallBase", y0: 0, y1: sill },
        { material: "glassClear", y0: sill, y1: full },
      ];
    case "glazedFull":
      return [{ material: "glassClear", y0: 0, y1: full }];
    case "glazedTranslucent":
      return [{ material: "glassFrosted", y0: 0, y1: full }];
    case "glazedStriped":
      // Conference Room walls (user, 2026-12-06): solid from the floor to hip height, striped glass above,
      // the same make-up as the GenAI Head Cabin's glazed walls
      return [
        { material: "wallBase", y0: 0, y1: sill },
        { material: "glassStriped", y0: sill, y1: full },
      ];
    case "hubPanel":
      return [{ material: "hubPanel", y0: 0, y1: half }];
    default:
      return null;
  }
}

/** What fills an opening: a window keeps the wall below the sill and glazing above; a door is left open. */
function openingLayers(o: Opening, wall: Layer[], full: number, sill: number): Layer[] {
  if (o.kind !== "window") return [];
  const base = wall[0]?.material ?? "wallSolid";
  return [
    { material: base === "glassClear" ? "wallBase" : base, y0: 0, y1: sill },
    { material: "glassClear", y0: sill, y1: full },
  ];
}

interface Cut {
  from: number;
  to: number;
  opening: Opening;
}

/** Openings lying on a wall, as distances (du) from the wall's start point. */
export function openingsOnWall(w: Wall, openings: Opening[]): Cut[] {
  const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
  if (L < 1e-6) return [];
  const ux = (w.b[0] - w.a[0]) / L;
  const uy = (w.b[1] - w.a[1]) / L;
  const cuts: Cut[] = [];
  for (const o of openings) {
    const off = (p: Point) => Math.abs((p[0] - w.a[0]) * uy - (p[1] - w.a[1]) * ux);
    if (off(o.a) > COLLINEAR_TOL_DU || off(o.b) > COLLINEAR_TOL_DU) continue;
    const ta = (o.a[0] - w.a[0]) * ux + (o.a[1] - w.a[1]) * uy;
    const tb = (o.b[0] - w.a[0]) * ux + (o.b[1] - w.a[1]) * uy;
    const from = Math.max(0, Math.min(ta, tb));
    const to = Math.min(L, Math.max(ta, tb));
    if (to - from > 1) cuts.push({ from, to, opening: o });
  }
  return cuts.sort((p, q) => p.from - q.from);
}

/** Splits a wall of length L into solid pieces and opening pieces, in order. */
export function splitByOpenings(L: number, cuts: Cut[]): { from: number; to: number; opening?: Opening }[] {
  const out: { from: number; to: number; opening?: Opening }[] = [];
  let pos = 0;
  for (const c of cuts) {
    if (c.from < pos) continue; // overlapping openings: keep the first
    if (c.from > pos) out.push({ from: pos, to: c.from });
    out.push({ from: c.from, to: c.to, opening: c.opening });
    pos = c.to;
  }
  if (pos < L) out.push({ from: pos, to: L });
  return out;
}

function lerp(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export function centroid(poly: Point[]): Point {
  let a = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    const c = x0 * y1 - x1 * y0;
    a += c;
    x += (x0 + x1) * c;
    y += (y0 + y1) * c;
  }
  if (Math.abs(a) < 1e-9) return poly[0];
  return [x / (3 * a), y / (3 * a)];
}

/** A label point inside the polygon: the centroid if inside, else the centre of the widest horizontal span through it. */
export function labelPoint(poly: Point[]): Point {
  const c = centroid(poly);
  if (pointInPolygon(c, poly)) return c;
  const ys = poly.map((p) => p[1]);
  const y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const hits: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    if (y0 > y !== y1 > y) hits.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
  }
  hits.sort((p, q) => p - q);
  let best: Point = c;
  let width = -1;
  for (let i = 0; i + 1 < hits.length; i += 2) {
    if (hits[i + 1] - hits[i] > width) {
      width = hits[i + 1] - hits[i];
      best = [(hits[i] + hits[i + 1]) / 2, y];
    }
  }
  return best;
}

export function pointInPolygon(p: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
