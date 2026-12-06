import type { AdSpaceGeometry, Point } from "./types";

export class GeometryError extends Error {}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPoint = (v: unknown): v is Point => Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]);

/**
 * Structural check of the geometry file before it reaches the renderer.
 * Rejects the file (instead of rendering a partial or invented floor) when required data is missing.
 */
export function validateGeometry(raw: unknown): AdSpaceGeometry {
  if (!raw || typeof raw !== "object") throw new GeometryError("Geometry file is not a JSON object.");
  const g = raw as Record<string, unknown>;
  const fail = (msg: string): never => {
    throw new GeometryError(msg);
  };

  if (typeof g.schemaVersion !== "string") fail("Missing schemaVersion.");
  if (!g.schemaVersion?.toString().startsWith("0.")) fail(`Unsupported schemaVersion ${String(g.schemaVersion)}.`);
  const cal = g.calibration as { metresPerUnit?: unknown } | undefined;
  if (!cal || !isNum(cal.metresPerUnit) || cal.metresPerUnit <= 0) fail("Missing calibration.metresPerUnit.");
  const h = g.heightClassesM as Record<string, unknown> | undefined;
  for (const k of ["full", "half", "glazingSill", "dais", "tableTop"]) {
    if (!h || !isNum(h[k])) fail(`Missing heightClassesM.${k}.`);
  }
  for (const k of ["spaces", "walls", "openings", "pillars", "fixtures", "devices"]) {
    if (!Array.isArray(g[k])) fail(`Missing ${k} list.`);
  }

  const spaces = g.spaces as { id?: unknown; polygon?: unknown }[];
  if (spaces.length === 0) fail("Geometry has no spaces.");
  const ids = new Set<string>();
  for (const s of spaces) {
    if (typeof s.id !== "string") fail("A space has no id.");
    if (ids.has(s.id as string)) fail(`Duplicate space id ${String(s.id)}.`);
    ids.add(s.id as string);
    if (!Array.isArray(s.polygon) || s.polygon.length < 3 || !s.polygon.every(isPoint))
      fail(`Space ${String(s.id)} has an invalid polygon.`);
  }
  for (const w of g.walls as { id?: unknown; a?: unknown; b?: unknown }[]) {
    if (!isPoint(w.a) || !isPoint(w.b)) fail(`Wall ${String(w.id)} has invalid end points.`);
  }
  for (const o of g.openings as { id?: unknown; a?: unknown; b?: unknown }[]) {
    if (!isPoint(o.a) || !isPoint(o.b)) fail(`Opening ${String(o.id)} has invalid end points.`);
  }
  return raw as AdSpaceGeometry;
}
