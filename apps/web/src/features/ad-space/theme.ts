import type { MaterialKey } from "./geometry/build";

/**
 * PROVISIONAL colour tokens for the AD Space scene.
 * DESIGN.md gives the direction (near-black/deep navy, restrained electric blue and cyan, holographic glass)
 * but final HEX values are still to be selected and validated. Keep every scene colour here so the final
 * tokens can replace them in one place.
 */
export const SCENE_COLOURS = {
  background: "#05080f",
  floorRoom: "#0c1a33",
  floorCirculation: "#09111f",
  floorSelected: "#1d4ed8",
  floorHover: "#13305e",
  edge: "#3b9cff",
  edgeSelected: "#67e8f9",
} as const;

export interface MaterialStyle {
  color: string;
  opacity: number; // 1 = opaque
  emissive?: string;
  emissiveIntensity?: number;
  edges: boolean; // draw holographic edge lines (high-effects mode only)
}

export const MATERIALS: Record<MaterialKey, MaterialStyle> = {
  wallSolid: { color: "#16253f", opacity: 1, edges: true },
  wallBase: { color: "#1a2c4a", opacity: 1, edges: true },
  glassClear: { color: "#5cc8ff", opacity: 0.14, edges: true },
  glassFrosted: { color: "#8fb4dd", opacity: 0.38, edges: true },
  glassStriped: { color: "#7fa6d6", opacity: 0.3, edges: true },
  hubPanel: { color: "#1d3a5f", opacity: 1, edges: true },
  pillar: { color: "#111c30", opacity: 1, edges: true },
  table: { color: "#2a4a73", opacity: 1, edges: true },
  deskScreen: { color: "#3a5f8f", opacity: 0.7, edges: false },
  dais: { color: "#1b2d4a", opacity: 1, edges: true },
  rack: { color: "#24324a", opacity: 1, edges: true },
  display: { color: "#05070b", opacity: 1, emissive: "#0e3a73", emissiveIntensity: 0.6, edges: true },
  doorMarker: { color: "#22d3ee", opacity: 0.9, emissive: "#22d3ee", emissiveIntensity: 0.5, edges: false },
};
