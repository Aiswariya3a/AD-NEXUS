"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ModuleEntry } from "../home/modules";
import { hasUnsentInput, idleAction } from "./idle";
import { SHOW } from "./show";

interface ExperienceContextValue {
  /** Keeps the inactivity timers from firing while held (an AI answer arriving, a transition). Returns a release. */
  hold: () => () => void;
  /** Increments each time the homepage should replay its entrance (the show coming back to it). */
  arrivals: number;
  /** True while the self-running show is on: modules play to the room rather than to a visitor. */
  showing: boolean;
  /** At the homepage during the show: the module it should pick and open next. */
  pick: ModuleEntry["id"] | null;
}

const ExperienceContext = createContext<ExperienceContextValue>({ hold: () => () => {}, arrivals: 0, showing: false, pick: null });

export const useExperience = () => useContext(ExperienceContext);

/** Holds the inactivity timers for as long as `active` is true. */
export function useIdleHold(active: boolean) {
  const { hold } = useExperience();
  useEffect(() => (active ? hold() : undefined), [active, hold]);
}

// any of these is activity; only a deliberate touch, key or scroll stops the show (a nudged mouse does not)
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;
const STOPS_SHOW = new Set(["pointerdown", "keydown", "wheel", "touchstart"]);
const CHECK_EVERY_MS = 1000;

/**
 * Wraps every page. Owns the inactivity timers (SPEC §4.4) and the self-running show that replaced standby:
 * after 2 minutes without a visitor the kiosk goes home, after one more minute the show starts (clearing all
 * temporary visitor state), and it also starts when the kiosk opens. A touch stops the show where it is.
 */
export default function ExperienceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const atHome = pathname === "/";
  const [showing, setShowing] = useState(atHome); // the kiosk opens into the show
  const [step, setStep] = useState(0);
  const [session, setSession] = useState(0);
  const [arrivals, setArrivals] = useState(0);

  const lastActivity = useRef(0);
  const holds = useRef(0);
  const showingRef = useRef(showing);
  useEffect(() => {
    showingRef.current = showing;
  }, [showing]);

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

  // visitor activity resets the clock; a touch, key or scroll also stops the show, leaving the visitor where it is
  useEffect(() => {
    lastActivity.current = performance.now();
    const touch = (e: Event) => {
      lastActivity.current = performance.now();
      if (showingRef.current && STOPS_SHOW.has(e.type)) setShowing(false);
    };
    for (const e of ACTIVITY_EVENTS) window.addEventListener(e, touch, { capture: true, passive: true });
    return () => {
      for (const e of ACTIVITY_EVENTS) window.removeEventListener(e, touch, { capture: true });
    };
  }, []);

  // the inactivity check: home after 2 minutes, the show after 3 (never while held, never during the show)
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = performance.now();
      const held = holds.current > 0 || hasUnsentInput(document);
      if (held) lastActivity.current = now;
      const action = idleAction(now - lastActivity.current, { atHome, inStandby: showing, held });
      if (action === "goHome") {
        router.push("/");
      } else if (action === "standby") {
        setSession((s) => s + 1); // remount the pages: clears temporary visitor state
        setStep(0);
        setShowing(true);
        if (!atHome) router.push("/");
        else setArrivals((a) => a + 1);
      }
    }, CHECK_EVERY_MS);
    return () => window.clearInterval(id);
  }, [atHome, showing, router]);

  // the show: at home the homepage picks SHOW[step]; once that module is open it plays for its time, then home again
  const current = SHOW[step % SHOW.length];
  useEffect(() => {
    if (!showing || atHome) return;
    if (pathname !== current.href) {
      router.push("/"); // anywhere else (the show began elsewhere): start from the homepage
      return;
    }
    const id = window.setTimeout(() => {
      setStep((s) => (s + 1) % SHOW.length);
      setArrivals((a) => a + 1);
      router.push("/");
    }, current.ms);
    return () => window.clearTimeout(id);
  }, [showing, atHome, pathname, current, router]);

  const pick = showing && atHome ? current.id : null;
  const value = useMemo(() => ({ hold, arrivals, showing, pick }), [hold, arrivals, showing, pick]);

  return (
    <ExperienceContext.Provider value={value}>
      <div key={session} style={{ display: "contents" }}>
        {children}
      </div>
    </ExperienceContext.Provider>
  );
}
