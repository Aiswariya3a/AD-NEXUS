"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Standby from "../standby/Standby";
import { hasUnsentInput, idleAction } from "./idle";

interface ExperienceContextValue {
  /** Keeps the inactivity timers from firing while held (an AI answer arriving, a transition). Returns a release. */
  hold: () => () => void;
  /** Increments each time standby hands over to the homepage, so the homepage can play its entrance. */
  arrivals: number;
  /** True while standby covers the screen (including its activation). */
  inStandby: boolean;
}

const ExperienceContext = createContext<ExperienceContextValue>({ hold: () => () => {}, arrivals: 0, inStandby: false });

export const useExperience = () => useContext(ExperienceContext);

/** Holds the inactivity timers for as long as `active` is true. */
export function useIdleHold(active: boolean) {
  const { hold } = useExperience();
  useEffect(() => (active ? hold() : undefined), [active, hold]);
}

const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;
const CHECK_EVERY_MS = 1000;

/**
 * Wraps every page. Owns the standby state and the inactivity timers (SPEC §4.4): back to the homepage after
 * 2 minutes, standby after one more minute. Entering standby remounts the pages, which clears all temporary
 * visitor state (selected room, open panels, conversation). The kiosk starts in standby when it opens on `/`.
 */
export default function ExperienceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const atHome = pathname === "/";
  const [standby, setStandby] = useState(atHome); // pages are inert and the timers idle while true
  const [overlay, setOverlay] = useState(atHome); // the standby layer stays a moment longer, fading out
  const [session, setSession] = useState(0);
  const [arrivals, setArrivals] = useState(0);

  const lastActivity = useRef(0);
  const holds = useRef(0);

  const hold = useCallback(() => {
    holds.current += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      holds.current -= 1;
      lastActivity.current = performance.now(); // the clock restarts when a hold ends
    };
  }, []);

  // visitor activity resets the clock
  useEffect(() => {
    lastActivity.current = performance.now();
    const touch = () => {
      lastActivity.current = performance.now();
    };
    for (const e of ACTIVITY_EVENTS) window.addEventListener(e, touch, { capture: true, passive: true });
    return () => {
      for (const e of ACTIVITY_EVENTS) window.removeEventListener(e, touch, { capture: true });
    };
  }, []);

  // the inactivity check
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = performance.now();
      const held = holds.current > 0 || hasUnsentInput(document);
      if (held) lastActivity.current = now;
      const action = idleAction(now - lastActivity.current, { atHome, inStandby: standby, held });
      if (action === "goHome") {
        router.push("/");
      } else if (action === "standby") {
        setStandby(true);
        setOverlay(true);
        setSession((s) => s + 1); // remount the pages: clears temporary visitor state
        if (!atHome) router.push("/");
      }
    }, CHECK_EVERY_MS);
    return () => window.clearInterval(id);
  }, [atHome, standby, router]);

  // hand-over: the pages become touchable at once; the fading standby layer (which lets touches through) goes later
  const arriving = useCallback(() => {
    lastActivity.current = performance.now();
    setStandby(false);
    setArrivals((a) => a + 1);
  }, []);
  const activated = useCallback(() => setOverlay(false), []);

  const value = useMemo(() => ({ hold, arrivals, inStandby: standby }), [hold, arrivals, standby]);

  return (
    <ExperienceContext.Provider value={value}>
      <div key={session} inert={standby} style={{ display: "contents" }}>
        {children}
      </div>
      {overlay && <Standby onHandOver={arriving} onDone={activated} />}
    </ExperienceContext.Provider>
  );
}
