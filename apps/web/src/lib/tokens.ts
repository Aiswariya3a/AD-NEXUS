/**
 * PROVISIONAL design tokens (DESIGN.md §3 and §16: exact values are not yet approved).
 * Direction: near-black / deep navy, restrained electric blue and cyan, near-white text.
 * The same values are mirrored as CSS custom properties in src/app/globals.css; change both together.
 */
export const TOKENS = {
  background: "#05080f",
  accent: "#3b9cff", // electric blue
  accentStrong: "#2563eb",
  cyan: "#67e8f9", // secondary accent: fine highlights, scanning
  text: "#eef4ff",
  textMuted: "#9fb1cc",
} as const;

/** Motion durations (ms), also provisional. */
export const MOTION = {
  activationAccelerate: 450,
  activationBurst: 650,
  activationFadeFrom: 750,
  activationDone: 1200,
  enterModule: 420,
} as const;
