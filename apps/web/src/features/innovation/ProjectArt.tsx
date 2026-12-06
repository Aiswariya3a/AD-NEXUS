/**
 * Generated holographic cover art for a project without a demo video still. It is deterministic: the same team ID
 * always gives the same picture. The art is built from the project's own title (its monogram) and the AD NEXUS
 * palette, and makes no claim about what the project looks like.
 */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STOP = new Set(["a", "an", "the", "and", "for", "of", "to", "in", "with", "on", "ai", "based", "powered", "ai-based", "ai-powered", "smart"]);

function monogram(title: string): string {
  const words = title
    .replace(/[^A-Za-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w.toLowerCase()));
  return (words.length ? words : title.split(/\s+/))
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export default function ProjectArt({ seed, title, className }: { seed: string; title: string; className?: string }) {
  const r = rng(hash(seed));
  const id = `pa-${hash(seed).toString(36)}`;
  const hue = 196 + r() * 34; // electric blue to cyan
  const glows = Array.from({ length: 3 }, () => ({ x: 20 + r() * 260, y: 10 + r() * 160, s: 70 + r() * 110 }));
  const rings = Array.from({ length: 4 }, (_, i) => ({ r: 34 + i * 22 + r() * 8, a0: r() * 360, len: 60 + r() * 200 }));
  const cx = 190 + r() * 70;
  const cy = 80 + r() * 40;
  const nodes = Array.from({ length: 7 }, () => ({ x: 20 + r() * 260, y: 20 + r() * 150 }));
  const arc = (rad: number, a0: number, len: number) => {
    const p = (a: number) => [cx + rad * Math.cos((a * Math.PI) / 180), cy + rad * Math.sin((a * Math.PI) / 180)];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a0 + len);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${rad} ${rad} 0 ${len > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };

  return (
    <svg className={className} viewBox="0 0 300 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 70% 16%)`} />
          <stop offset="1" stopColor="hsl(222 60% 5%)" />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor={`hsl(${hue} 95% 60%)`} stopOpacity="0.55" />
          <stop offset="1" stopColor={`hsl(${hue} 95% 60%)`} stopOpacity="0" />
        </radialGradient>
        <pattern id={`${id}-grid`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform={`rotate(${(r() * 30 - 15).toFixed(1)})`}>
          <path d="M14 0H0V14" fill="none" stroke={`hsl(${hue} 90% 70%)`} strokeOpacity="0.09" strokeWidth="0.6" />
        </pattern>
      </defs>
      <rect width="300" height="190" fill={`url(#${id}-bg)`} />
      {glows.map((g, i) => (
        <circle key={i} cx={g.x} cy={g.y} r={g.s} fill={`url(#${id}-glow)`} />
      ))}
      <rect width="300" height="190" fill={`url(#${id}-grid)`} />
      {nodes.map((n, i) =>
        i ? (
          <line key={`l${i}`} x1={nodes[i - 1].x} y1={nodes[i - 1].y} x2={n.x} y2={n.y} stroke={`hsl(${hue} 90% 72%)`} strokeOpacity="0.18" strokeWidth="0.6" />
        ) : null,
      )}
      {nodes.map((n, i) => (
        <circle key={`n${i}`} cx={n.x} cy={n.y} r="1.6" fill={`hsl(${hue} 95% 80%)`} fillOpacity="0.7" />
      ))}
      {rings.map((g, i) => (
        <path key={i} d={arc(g.r, g.a0, g.len)} fill="none" stroke={`hsl(${hue + 8} 95% 72%)`} strokeOpacity={0.55 - i * 0.1} strokeWidth={i === 0 ? 2.4 : 1.1} strokeLinecap="round" />
      ))}
      <circle cx={cx} cy={cy} r="20" fill={`hsl(${hue} 95% 60%)`} fillOpacity="0.12" stroke={`hsl(${hue} 95% 75%)`} strokeOpacity="0.6" />
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="15"
        fontWeight="600"
        letterSpacing="1"
        fill="#eaf6ff"
        style={{ fontFamily: "inherit" }}
      >
        {monogram(title)}
      </text>
    </svg>
  );
}
