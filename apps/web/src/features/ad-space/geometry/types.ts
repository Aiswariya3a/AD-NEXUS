/**
 * Shape of `assets/geometry/ad-space.geometry.json` (schemaVersion 0.1), as far as the 3D view reads it.
 * Coordinates are drawing units (du); metres = du × calibration.metresPerUnit.
 * Plan axes: +x = North, +y = East (origin top-left of the hand-drawn plan).
 */
export type Point = [number, number];
export type Rect = [number, number, number, number]; // x0, y0, x1, y1 (du)

export interface Space {
  id: string;
  label: string;
  kind: "room" | "circulation" | string;
  selectable: boolean;
  polygon: Point[];
  areaM2?: number;
}

export interface Wall {
  id: string;
  a: Point;
  b: Point;
  heightClass: "full" | "half" | "fixture" | string;
  construction: string;
  thicknessM?: number;
}

export interface Opening {
  id: string;
  kind: "window" | "door" | "glassDoor" | "doubleDoor" | "glassDoubleDoor" | "emergencyExit" | string;
  a: Point;
  b: Point;
  widthM?: number;
}

export interface Pillar {
  id: string;
  polygon: Point[];
}

export interface Fixture {
  id: string;
  kind: string; // hubTable | benchDesk | sideTable | conferenceTable | dais | networkRack
  space?: string;
  polygon?: Point[];
  outlinePolygon?: Point[];
  topRects?: Rect[];
  /** Tabletop outlines (du); hub tables are curved (wave front, curved inside corners). Preferred over topRects. */
  topPolygons?: { outer: Point[]; holes: Point[][] }[];
  heightM?: number;
  screenHeightAboveTopM?: number;
}

export interface Device {
  id: string;
  kind: string; // wallDisplay | rtxWorkstation
  space?: string;
  a: Point;
  b: Point;
  heightM?: number;
  depthM?: number;
  mountBottomM?: number;
  mountTopM?: number;
}

export interface AdSpaceGeometry {
  schemaVersion: string;
  geometryVersion: string;
  status: string;
  calibration: { metresPerUnit: number; status?: string };
  heightClassesM: { full: number; half: number; glazingSill: number; dais: number; tableTop: number };
  wallThicknessM: Record<string, number>;
  spaces: Space[];
  walls: Wall[];
  openings: Opening[];
  pillars: Pillar[];
  fixtures: Fixture[];
  devices: Device[];
  extentsM?: { northSouth: number; eastWest: number };
}
