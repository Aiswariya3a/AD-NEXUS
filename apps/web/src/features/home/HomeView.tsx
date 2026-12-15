"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion, useWebGL } from "@/lib/browser";
import { MOTION } from "@/lib/tokens";
import type { SceneModel } from "../ad-space/geometry/build";
import { loadAdSpace } from "../ad-space/geometry/load";
import { useExperience, useIdleHold } from "../shell/ExperienceShell";
import { PICK_HOLD_MS, PICK_SWEEP, pickSequence } from "../shell/show";
import ModuleIcon from "./ModuleIcon";
import { MODULES, type ModuleEntry } from "./modules";
import styles from "./Home.module.css";

const HomeScene = dynamic(() => import("./HomeScene"), { ssr: false });

const ORBIT_RAD_PER_S = (Math.PI * 2) / 180; // one slow orbit every three minutes
const START_ANGLE = -Math.PI * 0.75; // AD Space starts top-left; the others follow round the ellipse
const WORDMARK = "AD NEXUS";

type ModelState = { kind: "loading" } | { kind: "error" } | { kind: "ready"; model: SceneModel };

/**
 * Homepage (SPEC §4.2, DESIGN.md §6): the AD NEXUS wordmark, the department floor as a hologram in the centre
 * and the four module symbols orbiting it on a drawn track. First touch on a symbol makes it glow, links it to
 * Each symbol always shows its name (user, 2026-12-06: the symbols must read clearly as buttons). One touch
 * acts: an available module opens; one not built yet says so. Touching the hologram opens AD Space.
 */
export default function HomeView() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const webgl = useWebGL();
  const { arrivals, pick } = useExperience();
  const [modelState, setModelState] = useState<ModelState>({ kind: "loading" });
  const [selected, setSelected] = useState<ModuleEntry["id"] | null>(null);
  const [entering, setEntering] = useState<string | null>(null);
  const [touching, setTouching] = useState(false); // the orbit stops under the visitor's finger
  useIdleHold(entering !== null);

  // the intro plays on mount and each time the show comes back to the homepage
  const introToken = arrivals;
  const [landed, setLanded] = useState(false); // the show's pick has settled on its module

  useEffect(() => {
    let cancelled = false;
    loadAdSpace()
      .then(({ model }) => !cancelled && setModelState({ kind: "ready", model }))
      .catch(() => !cancelled && setModelState({ kind: "error" }));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    MODULES.forEach((m) => m.href && router.prefetch(m.href));
  }, [router]);

  // Next.js (cacheComponents) hides this route instead of unmounting it, keeping its state. Clear the
  // "opening a module" state when it is hidden, so returning shows the normal homepage, not the dive.
  useLayoutEffect(
    () => () => {
      setEntering(null);
      setSelected(null);
      setTouching(false);
    },
    [],
  );

  // ---- orbit: symbols on an ellipse around the hologram, a drawn track, and a link line to the selected one
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<SVGEllipseElement>(null);
  const link = useRef<SVGLineElement>(null);
  const symbols = useRef(new Map<string, HTMLElement>());
  const angle = useRef(START_ANGLE);
  const selectedRef = useRef(selected);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);
  const paused = touching || entering !== null || reducedMotion;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    // layout is measured only on start and resize, never per frame (no forced reflow in the animation loop)
    let box = { cx: 0, cy: 0, rx: 0, ry: 0 };
    const measure = () => {
      const el = stage.current;
      if (!el) return;
      const width = el.clientWidth;
      const height = el.clientHeight;
      const rx = Math.min(width * 0.4, height * 0.78);
      box = { cx: width / 2, cy: height / 2, rx, ry: Math.min(height * 0.38, rx * 0.62) };
      track.current?.setAttribute("cx", box.cx.toFixed(1));
      track.current?.setAttribute("cy", box.cy.toFixed(1));
      track.current?.setAttribute("rx", box.rx.toFixed(1));
      track.current?.setAttribute("ry", box.ry.toFixed(1));
    };
    const place = () => {
      const { cx, cy, rx, ry } = box;
      MODULES.forEach((m, i) => {
        const node = symbols.current.get(m.id);
        if (!node) return;
        const a = angle.current + (i * Math.PI) / 2;
        const x = Math.cos(a) * rx;
        const y = Math.sin(a) * ry;
        node.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        const z = y > 0 ? "3" : "1"; // symbols passing in front of the hologram sit above it
        if (node.style.zIndex !== z) node.style.zIndex = z;
        if (node.style.visibility !== "visible") node.style.visibility = "visible";
        if (m.id === selectedRef.current && link.current) {
          link.current.setAttribute("x1", (cx + x).toFixed(1));
          link.current.setAttribute("y1", (cy + y).toFixed(1));
          link.current.setAttribute("x2", cx.toFixed(1));
          link.current.setAttribute("y2", cy.toFixed(1));
        }
      });
    };
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!paused) angle.current += dt * ORBIT_RAD_PER_S;
      place();
      raf = requestAnimationFrame(tick);
    };
    const onResize = () => {
      measure();
      place();
    };
    onResize();
    window.addEventListener("resize", onResize);
    if (!paused) raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
    };
  }, [paused, selected, introToken]); // the layer remounts on each intro

  // ---- opening a module
  const open = useCallback(
    (href: string) => {
      if (entering) return;
      setEntering(href);
      if (reducedMotion) router.push(href);
      else window.setTimeout(() => router.push(href), MOTION.enterModule);
    },
    [entering, reducedMotion, router],
  );

  // ---- the self-running show: the highlight sweeps round the symbols, slows, lands on the next module and opens it
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(() => {
    const target = MODULES.find((m) => m.id === pick);
    if (!target?.href) return;
    const href = target.href;
    const sequence = reducedMotion ? [target.id] : pickSequence(MODULES.map((m) => m.id), target.id);
    const timers: number[] = [];
    let at = reducedMotion ? 1500 : 2600; // let the homepage's entrance play first
    sequence.forEach((id, i) => {
      timers.push(window.setTimeout(() => setSelected(id), at));
      at += reducedMotion ? 0 : PICK_SWEEP[i];
    });
    timers.push(window.setTimeout(() => setLanded(true), at));
    timers.push(window.setTimeout(() => openRef.current(href), at + PICK_HOLD_MS));
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      setLanded(false);
    };
  }, [pick, reducedMotion]);

  const touchSymbol = (m: ModuleEntry) => {
    setSelected(m.id);
    if (m.href) open(m.href);
  };

  const rootClass = [
    styles.home,
    entering === "/space" ? styles.diving : entering ? styles.leaving : "",
  ].join(" ");

  return (
    <main
      className={rootClass}
      onPointerDown={(e) => {
        setTouching(true);
        if ((e.target as HTMLElement).dataset.backdrop) setSelected(null);
      }}
      onPointerUp={() => setTouching(false)}
      onPointerCancel={() => setTouching(false)}
    >
      {modelState.kind === "ready" && webgl && (
        <HomeScene model={modelState.model} reducedMotion={reducedMotion} introToken={introToken} diving={entering === "/space"} />
      )}
      <div className={styles.vignette} aria-hidden="true" />

      {/* the DOM layer replays its entrance whenever the intro plays */}
      <div key={introToken} className={styles.layer} ref={stage} data-backdrop="true">
        <svg className={styles.orbit} aria-hidden="true">
          <ellipse ref={track} className={styles.track} />
          <line ref={link} className={selected ? `${styles.link} ${styles.linkOn}` : styles.link} />
        </svg>

        <header className={styles.brand}>
          <h1 className={styles.wordmark} aria-label={WORDMARK}>
            {WORDMARK.split("").map((c, i) => (
              <span key={i} aria-hidden="true" style={{ animationDelay: `${600 + i * 55}ms` }}>
                {c === " " ? " " : c}
              </span>
            ))}
          </h1>
          <p className={styles.department}>AI &amp; Data Science · KGiSL School of Innovation</p>
        </header>

        {(modelState.kind === "error" || !webgl) && (
          <p className={styles.modelNote}>The 3D model is unavailable on this display.</p>
        )}
        <button
          type="button"
          className={styles.modelButton}
          aria-label="Open AD Space, the 3D model of the department floor"
          onClick={() => open("/space")}
        />

        {MODULES.map((m, i) => {
          const isSelected = selected === m.id;
          const settled = !pick || landed; // during the show's sweep the symbols light up without "Opening…"
          return (
            <div
              key={m.id}
              className={isSelected ? `${styles.symbol} ${styles.symbolSelected}` : styles.symbol}
              ref={(el) => {
                if (el) symbols.current.set(m.id, el);
                else symbols.current.delete(m.id);
              }}
            >
              <div className={styles.symbolInner} style={{ animationDelay: `${1100 + i * 140}ms` }}>
                <button
                  type="button"
                  className={styles.symbolButton}
                  aria-label={m.href ? m.label : `${m.label} (not available yet)`}
                  aria-pressed={isSelected}
                  onClick={() => touchSymbol(m)}
                  onPointerEnter={() => setTouching(true)}
                  onPointerLeave={() => setTouching(false)}
                >
                  <span className={styles.symbolHalo} aria-hidden="true" />
                  <ModuleIcon id={m.id} />
                </button>
                <div className={styles.symbolLabel} aria-hidden="true">
                  <span className={styles.symbolName}>{m.label}</span>
                  {isSelected && !m.href && <span className={styles.symbolHint}>Coming soon · not built yet</span>}
                  {isSelected && m.href && settled && <span className={styles.symbolHint}>Opening…</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p key={`hint-${introToken}`} className={styles.hint}>
        <span className={styles.hintLine} aria-hidden="true" />
        <span className={styles.hintTouch} aria-hidden="true" />
        <span className={styles.hintText}>Touch a module to explore</span>
        <span className={`${styles.hintLine} ${styles.hintLineEnd}`} aria-hidden="true" />
      </p>
      <div className={styles.flash} aria-hidden="true" />
    </main>
  );
}
