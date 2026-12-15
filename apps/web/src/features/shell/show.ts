/**
 * The self-running show (user, 2026-12-15; replaces the standby screen of SPEC §4.1): while nobody is using the
 * kiosk, the homepage picks each module in turn, opens it and lets it play, then comes back and picks the next.
 * A touch anywhere stops the show and leaves the visitor on whatever is showing, ready to use.
 */
import type { ModuleEntry } from "../home/modules";

export interface ShowStep {
  id: ModuleEntry["id"];
  href: string;
  ms: number;
}

const MIN = 60_000;

/** In order. The project wall leads and stays longest (user: "project wall for 15 mins, pulse for few mins"). */
export const SHOW: readonly ShowStep[] = [
  { id: "innovation", href: "/innovation", ms: 15 * MIN },
  { id: "pulse", href: "/pulse", ms: 3 * MIN },
  { id: "space", href: "/space", ms: 3 * MIN },
  { id: "intelligence", href: "/intelligence", ms: 2 * MIN },
];

/** How long the homepage's pick takes: the highlight sweeps the symbols, slows and lands, then the module opens. */
export const PICK_SWEEP = [90, 90, 90, 90, 100, 110, 120, 140, 160, 190, 230, 280, 340, 420, 520];
export const PICK_HOLD_MS = 1400;

/** The symbols to light in turn, ending on `target`: a sweep round the orbit that slows as it lands. */
export function pickSequence<T>(order: readonly T[], target: T, steps = PICK_SWEEP.length): T[] {
  const end = order.indexOf(target);
  if (end < 0) return [target];
  const start = (((end - (steps - 1)) % order.length) + order.length) % order.length;
  return Array.from({ length: steps }, (_, i) => order[(start + i) % order.length]);
}
