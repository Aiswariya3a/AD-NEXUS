/**
 * Lightweight 2D-canvas particle field: slow ambient dust plus one-off bursts of light.
 *
 * Performance: each glow is a sprite rendered once and stamped with drawImage (no per-particle gradients), the
 * canvas resolution is capped (soft glow does not need full 4K pixels), and bursts are capped in count.
 */
export interface ParticleField {
  /** Throws light outward from a circle of radius `r` (CSS px) around (x, y). */
  burst: (x: number, y: number, r: number, count?: number) => void;
  stop: () => void;
}

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number; // seconds left; Infinity for ambient dust
  max: number;
  size: number;
  hue: 0 | 1; // 0 = electric blue, 1 = cyan
  phase: number;
}

const COLOURS = ["59,156,255", "103,232,249"]; // provisional tokens: accent, cyan
const MAX_CANVAS_PIXELS = 2_500_000;
const MAX_PARTICLES = 700;

function glowSprite(rgb: string): HTMLCanvasElement {
  const s = 64;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.25, `rgba(${rgb},0.55)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return c;
}

export function startParticles(canvas: HTMLCanvasElement, opts: { ambient: number; still?: boolean }): ParticleField {
  const ctx = canvas.getContext("2d", { alpha: true });
  const sprites = COLOURS.map(glowSprite);
  let scale = 1;
  let w = 0;
  let h = 0;
  const resize = () => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    scale = Math.min(window.devicePixelRatio || 1, 1, Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, w * h)));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  const ps: P[] = [];
  for (let i = 0; i < opts.ambient; i++) {
    ps.push({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 6,
      vy: -4 - Math.random() * 10,
      life: Infinity,
      max: Infinity,
      size: 0.6 + Math.random() * 1.6,
      hue: Math.random() < 0.35 ? 1 : 0,
      phase: Math.random() * Math.PI * 2,
    });
  }

  let raf = 0;
  let last = performance.now();
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      let a: number;
      if (p.life === Infinity) {
        if (!opts.still) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y < -10) p.y = h + 10;
          if (p.x < -10) p.x = w + 10;
          else if (p.x > w + 10) p.x = -10;
        }
        a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(now / 900 + p.phase));
      } else {
        p.life -= dt;
        if (p.life <= 0) {
          ps[i] = ps[ps.length - 1]; // swap-remove: order does not matter
          ps.pop();
          continue;
        }
        const drag = 1 - dt * 1.4;
        p.vx *= drag;
        p.vy *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        a = Math.min(1, (p.life / p.max) * 1.6);
      }
      const d = p.size * (p.life === Infinity ? 8 : 11);
      ctx.globalAlpha = a;
      ctx.drawImage(sprites[p.hue], p.x - d / 2, p.y - d / 2, d, d);
    }
    ctx.globalAlpha = 1;
  };
  raf = requestAnimationFrame(frame);

  return {
    burst(x, y, r, count = 360) {
      const n = Math.min(count, MAX_PARTICLES - ps.length);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const r0 = r * (0.15 + Math.random() * 0.95);
        const speed = 160 + Math.random() * 520;
        const max = 0.7 + Math.random() * 0.9;
        ps.push({
          x: x + Math.cos(a) * r0,
          y: y + Math.sin(a) * r0,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: max,
          max,
          size: 0.8 + Math.random() * 1.8,
          hue: Math.random() < 0.6 ? 1 : 0,
          phase: 0,
        });
      }
    },
    stop() {
      cancelAnimationFrame(raf);
      ro.disconnect();
    },
  };
}
