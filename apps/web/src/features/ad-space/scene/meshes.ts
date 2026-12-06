import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BoxPrim, MaterialKey, PrismPrim, SceneModel } from "../geometry/build";

/**
 * Turns the renderer-neutral scene model into a few merged geometries, one per material,
 * so the whole floor draws in roughly a dozen draw calls.
 */
export function boxGeometry(b: BoxPrim): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]);
  geo.rotateY(b.rotY);
  geo.translate(b.center[0], b.center[1], b.center[2]);
  return geo;
}

/** Extrudes a world-space (x, z) polygon vertically between y0 and y1. */
export function prismGeometry(p: PrismPrim): THREE.BufferGeometry {
  // Shape lives in the XY plane; after rotating -90° about X, shape y becomes world -z, so negate z here.
  const shape = new THREE.Shape(p.polygon.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of p.holes ?? []) shape.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: p.y1 - p.y0, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, p.y0, 0);
  return geo;
}

export function floorGeometry(polygon: [number, number][], thickness = 0.04): THREE.BufferGeometry {
  return prismGeometry({ material: "dais", polygon, y0: -thickness, y1: 0 });
}

export function mergedByMaterial(model: SceneModel): Map<MaterialKey, THREE.BufferGeometry> {
  const parts = new Map<MaterialKey, THREE.BufferGeometry[]>();
  const add = (k: MaterialKey, g: THREE.BufferGeometry) => {
    // merging requires matching attributes: drop uv groups differences by keeping position/normal only
    const clean = new THREE.BufferGeometry();
    const nonIndexed = g.index ? g.toNonIndexed() : g;
    clean.setAttribute("position", nonIndexed.getAttribute("position"));
    clean.setAttribute("normal", nonIndexed.getAttribute("normal"));
    if (!parts.has(k)) parts.set(k, []);
    parts.get(k)!.push(clean);
    g.dispose();
  };
  for (const b of model.boxes) add(b.material, boxGeometry(b));
  for (const p of model.prisms) add(p.material, prismGeometry(p));
  const out = new Map<MaterialKey, THREE.BufferGeometry>();
  for (const [k, list] of parts) {
    const merged = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    if (merged) out.set(k, merged);
  }
  return out;
}
