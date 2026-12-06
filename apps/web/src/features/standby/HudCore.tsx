import styles from "./HudCore.module.css";

/** SVG arc path on a circle of radius r from angle a0 to a1 (degrees, 0 = up, clockwise). */
function arc(r: number, a0: number, a1: number): string {
  const p = (a: number) => {
    const t = ((a - 90) * Math.PI) / 180;
    return `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`;
  };
  return `M ${p(a0)} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${p(a1)}`;
}

function ticks(r0: number, r1: number, count: number, every = 0, rLong = r0) {
  return Array.from({ length: count }, (_, i) => {
    const t = ((i * 360) / count - 90) * (Math.PI / 180);
    const inner = every && i % every === 0 ? rLong : r0;
    return `M ${(inner * Math.cos(t)).toFixed(2)} ${(inner * Math.sin(t)).toFixed(2)} L ${(r1 * Math.cos(t)).toFixed(2)} ${(r1 * Math.sin(t)).toFixed(2)}`;
  }).join(" ");
}

const SEGMENTS = Array.from({ length: 12 }, (_, i) => arc(160, i * 30 + 4, i * 30 + 26)).join(" ");
const OUTER_TICKS = ticks(234, 242, 120, 10, 224);
const INNER_TICKS = ticks(96, 104, 48);
const LABELS = [0, 90, 180, 270];

/**
 * The standby core: an original holographic HUD in the "AI assistant core" genre. Concentric rings (segmented
 * arcs, tick scales, dashed tracks) turn at different speeds and directions around a glowing centre, with a
 * radar sweep behind them.
 *
 * Performance: every ring is its own layer (a div holding a small SVG). Only the div's transform animates, so
 * the browser composites the already-drawn ring on the GPU instead of redrawing SVG and glow every frame.
 */
const VIEW = "-260 -260 520 520";

function Ring({ spin, children }: { spin?: string; children: React.ReactNode }) {
  return (
    <div className={`${styles.layer} ${spin ?? ""}`}>
      <svg className={styles.svg} viewBox={VIEW}>
        {children}
      </svg>
    </div>
  );
}

const HEX = Array.from({ length: 6 }, (_, i) => {
  const t = ((i * 60 - 90) * Math.PI) / 180;
  return `${(20 * Math.cos(t)).toFixed(2)},${(20 * Math.sin(t)).toFixed(2)}`;
}).join(" ");

export default function HudCore({ className }: { className?: string }) {
  return (
    <div className={`${styles.hud} ${className ?? ""}`} aria-hidden="true">
      {/* static haze */}
      <div className={styles.layer}>
        <svg className={styles.plain} viewBox={VIEW}>
          <defs>
            <radialGradient id="hud-haze" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#3b9cff" stopOpacity="0.28" />
              <stop offset="0.55" stopColor="#1d4ed8" stopOpacity="0.08" />
              <stop offset="1" stopColor="#1d4ed8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle r="258" fill="url(#hud-haze)" />
        </svg>
      </div>
      <div className={styles.sweep} />

      {/* outer scale with long ticks every 30° and bearing labels */}
      <Ring spin={styles.slowRev}>
        <circle r="246" className={styles.thin} />
        <path d={OUTER_TICKS} className={styles.tick} />
        {LABELS.map((deg) => (
          <text key={deg} className={styles.label} transform={`rotate(${deg}) translate(0 -212)`} textAnchor="middle">
            {String(deg).padStart(3, "0")}
          </text>
        ))}
      </Ring>

      {/* three bright arcs of different lengths */}
      <Ring spin={styles.med}>
        <circle r="204" className={styles.faint} />
        <path d={arc(204, 10, 80)} className={styles.arcBright} />
        <path d={arc(204, 140, 180)} className={styles.arcBright} />
        <path d={arc(204, 250, 270)} className={styles.arcBright} />
      </Ring>

      {/* dashed track */}
      <Ring spin={styles.slow}>
        <circle r="186" className={styles.dashed} />
      </Ring>

      {/* segmented band */}
      <Ring spin={styles.fastRev}>
        <path d={SEGMENTS} className={styles.segment} />
      </Ring>

      {/* paired cyan arcs */}
      <Ring spin={styles.med2}>
        <circle r="130" className={styles.thin} />
        <path d={arc(130, 20, 120)} className={styles.arcCyan} />
        <path d={arc(130, 200, 300)} className={styles.arcCyan} />
      </Ring>

      {/* inner tick ring */}
      <Ring spin={styles.rev}>
        <path d={INNER_TICKS} className={styles.tick} />
      </Ring>

      {/* pulsing ring */}
      <Ring spin={styles.pulse}>
        <circle r="76" className={styles.pulseRing} />
      </Ring>

      {/* three thick arcs close to the centre */}
      <Ring spin={styles.fast}>
        <path d={arc(60, 0, 90)} className={styles.arcThick} />
        <path d={arc(60, 120, 210)} className={styles.arcThick} />
        <path d={arc(60, 240, 330)} className={styles.arcThick} />
      </Ring>

      {/* the core */}
      <div className={`${styles.layer} ${styles.breathe}`}>
        <svg className={styles.plain} viewBox={VIEW}>
          <defs>
            <radialGradient id="hud-core" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="0.25" stopColor="#a5f3fc" stopOpacity="0.95" />
              <stop offset="0.6" stopColor="#3b9cff" stopOpacity="0.45" />
              <stop offset="1" stopColor="#3b9cff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle r="44" fill="url(#hud-core)" />
        </svg>
      </div>
      <Ring spin={styles.hexSpin}>
        <polygon points={HEX} className={styles.hex} />
      </Ring>
    </div>
  );
}
