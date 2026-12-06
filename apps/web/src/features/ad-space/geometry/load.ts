import { buildScene, type SceneModel } from "./build";
import type { AdSpaceGeometry } from "./types";
import { validateGeometry } from "./validate";

export const GEOMETRY_URL = "/geometry/ad-space.geometry.json";

export interface LoadedAdSpace {
  geometry: AdSpaceGeometry;
  model: SceneModel;
}

let pending: Promise<LoadedAdSpace> | null = null;

/**
 * Loads, validates and builds the AD Space floor once per page session; the homepage miniature and the full
 * AD Space view share the result. A failed load is not cached, so the next caller tries again.
 */
export function loadAdSpace(): Promise<LoadedAdSpace> {
  if (!pending) {
    pending = fetch(GEOMETRY_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`The geometry file could not be loaded (HTTP ${r.status}).`);
        return r.json();
      })
      .then((raw) => {
        const geometry = validateGeometry(raw);
        return { geometry, model: buildScene(geometry) };
      })
      .catch((e: unknown) => {
        pending = null;
        throw e;
      });
  }
  return pending;
}
