"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/browser";
import { startParticles, type ParticleField } from "@/lib/particles";
import { MOTION } from "@/lib/tokens";
import HudCore from "./HudCore";
import styles from "./Standby.module.css";

export interface StandbyProps {
  /** Called when the homepage should start building in, part-way through activation. */
  onHandOver: () => void;
  /** Called when activation has finished and standby should be removed. */
  onDone: () => void;
}

const SPIN_UP = 12; // ring speed multiplier reached at the end of the acceleration

/**
 * Standby (SPEC §4.1, DESIGN.md §7): a holographic HUD core turning slowly over drifting light, with the
 * AD NEXUS wordmark below. A touch anywhere (or Enter/Space) activates it: the rings spin up, the core flares
 * and bursts into particles, and the homepage builds in behind. Reduced motion skips straight to the homepage.
 */
export default function Standby({ onHandOver, onDone }: StandbyProps) {
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<"idle" | "accelerating" | "burst">("idle");
  const root = useRef<HTMLDivElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const field = useRef<ParticleField | null>(null);
  const started = useRef(false);
  const timers = useRef<number[]>([]);

  useEffect(() => root.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    if (!canvas.current) return;
    const f = startParticles(canvas.current, { ambient: reducedMotion ? 60 : 140, still: reducedMotion });
    field.current = f;
    return () => f.stop();
  }, [reducedMotion]);

  const activate = useCallback(() => {
    if (started.current) return;
    started.current = true;
    if (reducedMotion) {
      onHandOver();
      onDone();
      return;
    }
    setPhase("accelerating");
    const anims = hud.current?.getAnimations({ subtree: true }) ?? [];
    const t0 = performance.now();
    const ramp = (now: number) => {
      const k = Math.min((now - t0) / MOTION.activationAccelerate, 1);
      const rate = 1 + (SPIN_UP - 1) * k * k;
      anims.forEach((a) => a.updatePlaybackRate(rate));
      if (k < 1) requestAnimationFrame(ramp);
    };
    requestAnimationFrame(ramp);
    // both timers are set once here: changing phase must not cancel them (that left the page inert)
    timers.current.push(
      window.setTimeout(() => {
        setPhase("burst");
        const r = hud.current?.getBoundingClientRect();
        if (r) field.current?.burst(r.left + r.width / 2, r.top + r.height / 2, r.width / 2);
        onHandOver();
      }, MOTION.activationAccelerate),
      window.setTimeout(onDone, MOTION.activationDone),
    );
  }, [reducedMotion, onHandOver, onDone]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);

  return (
    <div
      ref={root}
      className={`${styles.standby} ${phase !== "idle" ? styles.accelerating : ""} ${phase === "burst" ? styles.burst : ""}`}
      role="button"
      tabIndex={0}
      aria-label="AD NEXUS. Touch anywhere to begin."
      onPointerDown={activate}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      }}
    >
      <canvas ref={canvas} className={styles.particles} aria-hidden="true" />
      <div className={styles.scanlines} aria-hidden="true" />
      <div ref={hud} className={styles.core}>
        <HudCore />
      </div>
      <div className={styles.flash} aria-hidden="true" />
      <div className={styles.wordmark} aria-hidden="true">
        AD NEXUS
      </div>
      <p className={styles.hint} aria-hidden="true">
        Touch anywhere to begin
      </p>
    </div>
  );
}
