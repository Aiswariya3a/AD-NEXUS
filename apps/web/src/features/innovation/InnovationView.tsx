"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/browser";
import BackHome from "../shell/BackHome";
import { useExperience } from "../shell/ExperienceShell";
import { EMPTY_INNOVATION, displayUrl, lead, loadInnovation, type InnovationContent, type Project } from "./content";
import ProjectArt from "./ProjectArt";
import styles from "./Innovation.module.css";

const DRIFT_PX_PER_S = 22; // slow cinematic drift of the wall
const SPOT_MS = 7000; // each spotlit card plays its demo loop this long, then the next card on screen takes over
const RESUME_AFTER_MS = 6000; // the drift resumes this long after the visitor's last touch
const DRAG_THRESHOLD_PX = 10; // more movement than this is a swipe, not a touch on a card
// during the self-running show a project's demo film comes up large every so often while the wall drifts on
const SHOWCASE_FIRST_MS = 12_000;
const SHOWCASE_PLAY_MS = 30_000;
const SHOWCASE_GAP_MS = 15_000;

/**
 * AD Innovation (SPEC 7, DESIGN.md §12): a curated cinematic wall of student projects. The wall drifts slowly and
 * can be swiped; featured projects are larger. Touching a project opens a quick preview, which can open a
 * full-screen presentation that shows only the fields with content. Publications appear once published.
 */
export default function InnovationView() {
  const reducedMotion = useReducedMotion();
  const [content, setContent] = useState<InnovationContent | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [presenting, setPresenting] = useState(false);
  const { showing } = useExperience();
  const [showcaseId, setShowcaseId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadInnovation().then((c) => !cancelled && setContent(c));
    return () => {
      cancelled = true;
    };
  }, []);

  // Next.js keeps this route's state when the visitor leaves (cacheComponents); start fresh on the next visit
  useLayoutEffect(
    () => () => {
      setSelectedId(null);
      setPresenting(false);
    },
    [],
  );

  const data = content ?? EMPTY_INNOVATION;
  const projects = data.projects;
  const selected = useMemo(() => projects.find((p) => p.id === selectedId) ?? null, [projects, selectedId]);
  const index = selected ? projects.indexOf(selected) : -1;
  const step = useCallback(
    (d: number) => setSelectedId(projects[(index + d + projects.length) % projects.length].id),
    [projects, index],
  );

  // ---- the drifting, swipeable wall
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const offset = useRef(0);
  const loopWidth = useRef(0);
  const resumeAt = useRef(0);
  const drag = useRef<{ x: number; start: number; moved: boolean } | null>(null);
  const [looping, setLooping] = useState(false); // the list is repeated only when it is wider than the screen
  const paused = reducedMotion || selected !== null;

  useEffect(() => {
    const t = track.current;
    const v = viewport.current;
    if (!t || !v) return;
    const measure = () => {
      const copy = t.querySelector<HTMLElement>("[data-copy='0']");
      if (!copy) return;
      const w = copy.offsetWidth + parseFloat(getComputedStyle(t).columnGap || "0");
      loopWidth.current = w;
      setLooping(w > v.clientWidth);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(v);
    return () => ro.disconnect();
  }, [projects.length]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!paused && !drag.current && now > resumeAt.current && looping) offset.current -= DRIFT_PX_PER_S * dt;
      const w = loopWidth.current;
      if (looping && w > 0) offset.current = (((offset.current % w) - w) % w) || 0; // wrap into (-w, 0]
      if (track.current) track.current.style.transform = `translate3d(${offset.current.toFixed(1)}px,0,0)`;
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [paused, looping]);

  // ---- every card on screen plays its silent demo loop (they are small: 960x540, under 100 KB each)
  const [onScreen, setOnScreen] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const v = viewport.current;
    if (!v || reducedMotion) return;
    const io = new IntersectionObserver(
      (entries) =>
        setOnScreen((cur) => {
          const next = new Set(cur);
          for (const e of entries) {
            const key = (e.target as HTMLElement).dataset.spot!;
            if (e.isIntersecting) next.add(key);
            else next.delete(key);
          }
          return next;
        }),
      { root: v, threshold: 0.2 },
    );
    v.querySelectorAll("[data-spot]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [projects.length, looping, reducedMotion]);

  // ---- the showcase: while the show runs, one project's demo film at a time comes up large, then the next
  const showcased = showing ? (projects.find((p) => p.id === showcaseId) ?? null) : null;
  const films = useMemo(() => projects.filter((p) => p.video), [projects]);
  const nextFilm = useRef(0);
  useEffect(() => {
    if (!showing || !films.length) return;
    let id = 0;
    const open = () => {
      setShowcaseId(films[nextFilm.current++ % films.length].id);
      id = window.setTimeout(close, SHOWCASE_PLAY_MS);
    };
    const close = () => {
      setShowcaseId(null);
      id = window.setTimeout(open, SHOWCASE_GAP_MS);
    };
    id = window.setTimeout(open, SHOWCASE_FIRST_MS);
    return () => window.clearTimeout(id);
  }, [showing, films]);
  // a touch ends the show: the film on screen stays, as an ordinary preview the visitor can open
  const lastShowcase = useRef<string | null>(null);
  useEffect(() => {
    if (showing) lastShowcase.current = showcaseId;
    else if (lastShowcase.current) {
      setSelectedId((cur) => cur ?? lastShowcase.current);
      lastShowcase.current = null;
      setShowcaseId(null);
    }
  }, [showing, showcaseId]);

  // ---- the spotlight: one card on screen at a time is lit, so the eye has somewhere to go
  const [spotKey, setSpot] = useState<string | null>(null); // "copy:id"
  const spot = paused ? null : spotKey; // nothing is spotlit while a project is open or motion is reduced
  useEffect(() => {
    if (paused) return;
    const next = () => {
      const v = viewport.current;
      if (!v) return;
      const vr = v.getBoundingClientRect();
      const margin = vr.width * 0.12; // the card's centre is clear of the faded edges
      const cards = [...v.querySelectorAll<HTMLElement>("[data-spot]")]
        .map((el) => ({ key: el.dataset.spot!, r: el.getBoundingClientRect() }))
        .filter((c) => (c.r.left + c.r.right) / 2 >= vr.left + margin && (c.r.left + c.r.right) / 2 <= vr.right - margin)
        .sort((a, b) => a.r.left - b.r.left || a.r.top - b.r.top); // column by column, top card first
      if (!cards.length) return setSpot(null);
      setSpot((cur) => {
        const i = cards.findIndex((c) => c.key === cur);
        return cards[(i + 1) % cards.length].key; // the next card on screen; the first one if the last has drifted off
      });
    };
    const first = window.setTimeout(next, 1500);
    const id = window.setInterval(next, SPOT_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [paused, projects.length]);

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, start: offset.current, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > DRAG_THRESHOLD_PX) d.moved = true;
    if (d.moved && looping) offset.current = d.start + dx;
  };
  const endDrag = () => {
    resumeAt.current = performance.now() + RESUME_AFTER_MS;
    // keep the "moved" flag until the click that follows this pointerup has been ignored
    window.setTimeout(() => (drag.current = null), 0);
  };
  const touchCard = (p: Project) => {
    if (drag.current?.moved) return; // a swipe over a card is not a touch on it
    setSelectedId(p.id);
    setPresenting(false);
  };

  const copies = looping ? [0, 1] : [0];

  return (
    <main className={styles.root}>
      <div className={styles.backdrop} aria-hidden="true" />

      <header className={styles.header}>
        <BackHome />
        <div className={styles.heading}>
          <h1 className={styles.title}>AD Innovation</h1>
          <p className={styles.subtitle}>Student projects from the AI &amp; Data Science lab</p>
        </div>
      </header>

      {content && projects.length === 0 && (
        <p className={styles.empty}>Projects will appear here once the curated project list has been published.</p>
      )}

      <div
        ref={viewport}
        className={styles.viewport}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div ref={track} className={styles.track}>
          {copies.map((copy) => (
            <div key={copy} className={styles.wall} data-copy={copy} aria-hidden={copy === 1 ? true : undefined}>
              {projects.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  tabIndex={copy === 1 ? -1 : 0}
                  data-spot={p.loop ? `${copy}:${p.id}` : undefined}
                  className={[
                    styles.card,
                    p.featured ? styles.featured : "",
                    p.id === selectedId ? styles.cardOn : "",
                    spot === `${copy}:${p.id}` ? styles.spot : "",
                  ].join(" ")}
                  style={{ animationDelay: `${Math.min(i, 14) * 70}ms` }}
                  onClick={() => touchCard(p)}
                >
                  <Media project={p} play={(onScreen.has(`${copy}:${p.id}`) || spot === `${copy}:${p.id}`) && !reducedMotion} />
                  {spot === `${copy}:${p.id}` && <span className={styles.spotBar} aria-hidden="true" />}
                  <span className={styles.cardShade} aria-hidden="true" />
                  <span className={styles.cardTop}>
                    {p.featured && <span className={styles.badge}>Featured</span>}
                    {p.domain && <span className={styles.domain}>{p.domain}</span>}
                  </span>
                  <span className={styles.cardInfo}>
                    <span className={styles.cardTitle}>{p.title}</span>
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {projects.length > 0 && !selected && !showcased && (
        <p className={styles.hint}>
          <span className={styles.hintLine} aria-hidden="true" />
          <span>Touch a project to explore · swipe to move the wall</span>
          <span className={`${styles.hintLine} ${styles.hintLineEnd}`} aria-hidden="true" />
        </p>
      )}

      {showcased && !selected && (
        <aside key={showcased.id} className={`${styles.preview} ${styles.showcase}`} aria-label={`Now showing: ${showcased.title}`}>
          <div className={styles.previewMedia}>
            <Media project={showcased} play={!reducedMotion} film />
            <span className={styles.nowShowing}>Now showing</span>
          </div>
          <div className={styles.previewBody}>
            <p className={styles.kicker}>
              {showcased.teamId}
              {showcased.domain ? ` · ${showcased.domain}` : ""}
            </p>
            <h2 className={styles.previewTitle}>{showcased.title}</h2>
            {showcased.contributors.length > 0 && <p className={styles.previewTeam}>{showcased.contributors.join(" · ")}</p>}
          </div>
        </aside>
      )}

      {selected && !presenting && (
        <aside key={selected.id} className={styles.preview} aria-live="polite" aria-label={`${selected.title} preview`}>
          <button type="button" className={styles.close} onClick={() => setSelectedId(null)} aria-label="Close preview">
            <CloseIcon />
          </button>
          <div className={styles.previewMedia}>
            <Media project={selected} play={!reducedMotion} />
          </div>
          <div className={styles.previewBody}>
            <p className={styles.kicker}>
              {selected.teamId}
              {selected.domain ? ` · ${selected.domain}` : ""}
            </p>
            <h2 className={styles.previewTitle}>{selected.title}</h2>
            {selected.endUser && <p className={styles.previewFor}>For {lowerFirst(lead(selected.endUser, 110)!)}</p>}
            {selected.contributors.length > 0 && <p className={styles.previewTeam}>{selected.contributors.join(" · ")}</p>}
            <button type="button" className={styles.open} onClick={() => setPresenting(true)}>
              {selected.video ? "Watch the demo and explore" : "Explore the project"}
            </button>
          </div>
        </aside>
      )}

      {selected && presenting && (
        <Presentation project={selected} onClose={() => setPresenting(false)} onStep={projects.length > 1 ? step : null} />
      )}

      {data.publications.length > 0 && !selected && (
        <section className={styles.publications} aria-label="Publications">
          <h2 className={styles.pubHeading}>Publications</h2>
          <ul>
            {data.publications.map((pub) => (
              <li key={pub.id}>
                <p className={styles.pubTitle}>{pub.title}</p>
                <p className={styles.pubMeta}>{[pub.venue, pub.year].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function Presentation({
  project: p,
  onClose,
  onStep,
}: {
  project: Project;
  onClose: () => void;
  onStep: ((d: number) => void) | null;
}) {
  // only the sections with content (SPEC 7.4)
  const sections: [string, string][] = (
    [
      ["The problem", p.problem],
      ["The solution", p.solution],
      ["How it works", p.howItWorks],
      ["Value", p.value],
      ["Outcomes", p.outcomes],
    ] as [string, string | null][]
  ).filter((s): s is [string, string] => Boolean(s[1]));

  return (
    <div key={p.id} className={styles.present} role="dialog" aria-modal="true" aria-label={p.title}>
      <div className={styles.presentScan} aria-hidden="true" />
      <div className={styles.presentBar}>
        <button type="button" className={styles.barButton} onClick={onClose}>
          <CloseIcon />
          <span>Back to the wall</span>
        </button>
        {onStep && (
          <div className={styles.stepper}>
            <button type="button" className={styles.barButton} onClick={() => onStep(-1)} aria-label="Previous project">
              <Arrow d="M15 5 8 12l7 7" />
            </button>
            <button type="button" className={styles.barButton} onClick={() => onStep(1)} aria-label="Next project">
              <Arrow d="m9 5 7 7-7 7" />
            </button>
          </div>
        )}
      </div>

      <div className={styles.presentBody}>
        <div className={styles.presentGrid}>
          <header className={styles.presentHead}>
            <p className={styles.kicker}>
              {p.teamId}
              {p.domain ? ` · ${p.domain}` : ""}
              {p.featured ? " · Featured" : ""}
            </p>
            <h2 className={styles.presentTitle}>{p.title}</h2>
            {p.endUser && <p className={styles.presentFor}>For {lowerFirst(p.endUser)}</p>}
          </header>

          <div className={styles.presentMain}>
            {p.video ? (
              <video className={styles.video} src={p.video} poster={p.image ?? undefined} controls playsInline preload="metadata" />
            ) : (
              <ProjectArt seed={p.teamId} title={p.title} className={styles.heroArt} />
            )}
            {sections.map(([title, text], i) => (
              <section key={title} className={styles.block} style={{ animationDelay: `${120 + i * 90}ms` }}>
                <h3>{title}</h3>
                <p>{text}</p>
              </section>
            ))}
          </div>

          <aside className={styles.presentSide}>
            {p.technologies.length > 0 && (
              <section className={styles.block}>
                <h3>Technologies</h3>
                <ul className={styles.chips}>
                  {p.technologies.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </section>
            )}
            {p.contributors.length > 0 && (
              <section className={styles.block}>
                <h3>Team</h3>
                <ul className={styles.team}>
                  {p.contributors.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </section>
            )}
            {(p.github || p.demo) && (
              <section className={styles.block}>
                <h3>Resources</h3>
                {p.github && (
                  <p className={styles.resource}>
                    <span>Code</span>
                    {displayUrl(p.github)}
                  </p>
                )}
                {p.demo && (
                  <p className={styles.resource}>
                    <span>Live demo</span>
                    {displayUrl(p.demo)}
                  </p>
                )}
              </section>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

/** The project's picture: the demo loop when playing, else its still, else generated art. */
function Media({ project: p, play, film = false }: { project: Project; play: boolean; film?: boolean }) {
  if (film && p.video && play) // the demo film itself, silent: it plays to the room, not to a visitor
    return <video className={styles.media} src={p.video} poster={p.image ?? undefined} autoPlay muted playsInline preload="auto" />;
  if (p.loop && play)
    return <video className={styles.media} src={p.loop} poster={p.image ?? undefined} autoPlay muted loop playsInline preload="none" />;
  if (p.image)
    // eslint-disable-next-line @next/next/no-img-element -- pre-sized local stills
    return <img className={styles.media} src={p.image} alt="" loading="lazy" decoding="async" />;
  return <ProjectArt seed={p.teamId} title={p.title} className={styles.media} />;
}

const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function Arrow({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
