/**
 * Inactivity rules (SPEC §4.4):
 * - after 2 minutes without visitor activity, return to the homepage;
 * - after one more minute (3 minutes in total), enter standby;
 * - never while something is held open: an AI answer still arriving, a transition, or a question the visitor
 *   has typed but not sent. A hold counts as activity, so the clock restarts once it is released.
 */
export const HOME_AFTER_MS = 2 * 60_000;
export const STANDBY_AFTER_MS = HOME_AFTER_MS + 60_000;

export type IdleAction = "none" | "goHome" | "standby";

export function idleAction(idleMs: number, opts: { atHome: boolean; inStandby: boolean; held: boolean }): IdleAction {
  if (opts.inStandby || opts.held) return "none";
  if (idleMs >= STANDBY_AFTER_MS) return "standby";
  if (idleMs >= HOME_AFTER_MS && !opts.atHome) return "goHome";
  return "none";
}

/** Text the visitor has typed but not sent, anywhere on the page (a field can also opt in with data-idle-hold). */
export function hasUnsentInput(root: ParentNode): boolean {
  if (root.querySelector("[data-idle-hold]")) return true;
  const fields = root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    "textarea, input:not([type]), input[type='text'], input[type='search']",
  );
  return Array.from(fields).some((f) => f.value.trim() !== "");
}
