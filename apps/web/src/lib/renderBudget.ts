/**
 * Render-resolution budget for full-screen canvases. A 4K panel at full resolution is ~8.3 million pixels per
 * frame, too many for smooth WebGL with glow effects on modest GPUs. We render at most `maxPixels` and let the
 * browser scale up; soft holographic glow hides the difference. Returns a device-pixel ratio for the canvas.
 */
export function budgetDpr(maxPixels = 4_000_000, cap = 1.25): number {
  if (typeof window === "undefined") return 1;
  const native = window.devicePixelRatio || 1;
  const fit = Math.sqrt(maxPixels / Math.max(1, window.innerWidth * window.innerHeight));
  return Math.max(0.5, Math.min(native, cap, fit));
}

/** Lowest ratio the adaptive step-down may reach. */
export const MIN_DPR = 0.5;
