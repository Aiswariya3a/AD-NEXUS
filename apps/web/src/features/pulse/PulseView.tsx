"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useReducedMotion } from "@/lib/browser";
import BackHome from "../shell/BackHome";
import ProjectArt from "../innovation/ProjectArt";
import {
  EMPTY_PULSE,
  arrange,
  dateBlock,
  displayUrl,
  formatDates,
  isRich,
  isUpcoming,
  loadPulse,
  localDay,
  type PulseContent,
  type PulseItem,
} from "./content";
import styles from "./Pulse.module.css";

const DRAG_THRESHOLD_PX = 10; // more movement than this is a swipe, not a touch on an item

// Today's date, re-read every minute: the kiosk runs for days and "upcoming" must stay true to the calendar.
// The server has no date to give (items load in the browser anyway), so it renders with an empty one.
const onTick = (cb: () => void) => {
  const id = window.setInterval(cb, 60_000);
  return () => window.clearInterval(id);
};
const useToday = () => useSyncExternalStore(onTick, () => localDay(new Date()), () => "");

/**
 * AD Pulse (SPEC 6, DESIGN.md §11): a holographic showcase wall of the lab's activities and achievements. Several
 * items are visible at once and the visitor swipes through them; nothing advances on its own. Featured items lead,
 * larger; the rest sit in category bands, newest first. Upcoming events carry a glowing date. Touching an item opens
 * a view sized to what the item has: a compact card for a small update, a full-screen view for a major one.
 */
export default function PulseView() {
  const reducedMotion = useReducedMotion();
  const [content, setContent] = useState<PulseContent | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const today = useToday();

  useEffect(() => {
    let cancelled = false;
    loadPulse().then((c) => !cancelled && setContent(c));
    return () => {
      cancelled = true;
    };
  }, []);

  // Next.js keeps this route's state when the visitor leaves (cacheComponents); start fresh on the next visit
  useLayoutEffect(() => () => setOpenId(null), []);

  const data = content ?? EMPTY_PULSE;
  const { featured, bands } = useMemo(() => arrange(data.items, data.categoryOrder), [data]);
  const open = useMemo(() => data.items.find((i) => i.id === openId) ?? null, [data, openId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // ---- the board scrolls sideways: touch uses native scrolling, a mouse drags it
  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, left: board.current?.scrollLeft ?? 0, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !board.current) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > DRAG_THRESHOLD_PX) d.moved = true;
    if (d.moved && e.pointerType === "mouse") board.current.scrollLeft = d.left - dx;
  };
  const endDrag = () => window.setTimeout(() => (drag.current = null), 0); // after the click that follows

  // "swipe to see more" only when there is more: with a few items everything already fits
  const [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    const el = board.current;
    if (!el) return;
    const measure = () => setScrollable(el.scrollWidth > el.clientWidth + 1);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const child of el.children) ro.observe(child);
    return () => ro.disconnect();
  }, [data]);
  const touch = (i: PulseItem) => {
    if (drag.current?.moved) return; // a swipe over an item is not a touch on it
    setOpenId(i.id);
  };

  const sample = data.sample;
  let n = 0; // entrance stagger

  return (
    <main className={styles.root}>
      <div className={styles.backdrop} aria-hidden="true" />

      <header className={styles.header}>
        <BackHome />
        <div className={styles.heading}>
          <h1 className={styles.title}>
            AD Pulse
            <PulseLine animate={!reducedMotion} />
          </h1>
          <p className={styles.subtitle}>Activities and achievements of the AI &amp; Data Science lab</p>
        </div>
        {sample && (
          <p className={styles.sampleNote} role="note">
            <strong>Sample content</strong>
            <span>For layout review only. These are not real department news.</span>
          </p>
        )}
      </header>

      {content && data.items.length === 0 && (
        <p className={styles.empty}>Activities and achievements will appear here once they have been published.</p>
      )}

      <div
        ref={board}
        className={styles.board}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {featured.length > 0 && (
          <section className={styles.featuredCol} aria-label="Featured">
            <h2 className={styles.bandTitle}>
              <span>Featured</span>
            </h2>
            <div className={styles.featuredList}>
              {featured.map((i) => (
                <FeaturedCard
                  key={i.id}
                  item={i}
                  upcoming={isUpcoming(i, today)}
                  sample={sample}
                  delay={n++ * 70}
                  onOpen={() => touch(i)}
                />
              ))}
            </div>
          </section>
        )}

        {bands.map((b) => (
          <section key={b.category} className={styles.band} aria-label={b.category}>
            <h2 className={styles.bandTitle}>
              <span>{b.category}</span>
              <span className={styles.count}>{b.items.length}</span>
            </h2>
            <div className={styles.bandList}>
              {b.items.map((i) => (
                <ItemCard
                  key={i.id}
                  item={i}
                  upcoming={isUpcoming(i, today)}
                  sample={sample}
                  delay={Math.min(n++, 20) * 50}
                  onOpen={() => touch(i)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      {data.items.length > 0 && !open && (
        <p className={styles.hint}>
          <span className={styles.hintLine} aria-hidden="true" />
          <span>Touch an item to read more{scrollable ? " · swipe to see more" : ""}</span>
          <span className={`${styles.hintLine} ${styles.hintLineEnd}`} aria-hidden="true" />
        </p>
      )}

      {open && <Detail item={open} upcoming={isUpcoming(open, today)} sample={sample} onClose={() => setOpenId(null)} />}
    </main>
  );
}

// ---------------------------------------------------------------- cards

interface CardProps {
  item: PulseItem;
  upcoming: boolean;
  sample: boolean;
  delay: number;
  onOpen: () => void;
}

function FeaturedCard({ item: i, upcoming, sample, delay, onOpen }: CardProps) {
  return (
    <button
      type="button"
      className={`${styles.featured} ${upcoming ? styles.isUpcoming : ""}`}
      style={{ animationDelay: `${delay}ms` }}
      onClick={onOpen}
    >
      <Cover item={i} className={styles.featuredMedia} />
      <span className={styles.shade} aria-hidden="true" />
      <span className={styles.tags}>
        <span className={styles.badge}>Featured</span>
        {upcoming && <UpcomingTag />}
        {sample && <span className={styles.sampleTag}>Sample</span>}
      </span>
      <span className={styles.featuredInfo}>
        <span className={styles.meta}>
          {i.category}
          {i.date && ` · ${formatDates(i.date, i.endDate)}`}
          {upcoming && i.venue && ` · ${i.venue}`}
        </span>
        <span className={styles.featuredTitle}>{i.title}</span>
        {i.summary && <span className={styles.featuredSummary}>{i.summary}</span>}
      </span>
    </button>
  );
}

function ItemCard({ item: i, upcoming, sample, delay, onOpen }: CardProps) {
  return (
    <button
      type="button"
      className={`${styles.item} ${upcoming ? styles.isUpcoming : ""}`}
      style={{ animationDelay: `${delay}ms` }}
      onClick={onOpen}
    >
      <span className={styles.itemInner}>
        {upcoming && i.date ? <DateBlock date={i.date} /> : <Cover item={i} className={styles.thumb} />}
        <span className={styles.itemBody}>
          <span className={styles.itemTags}>
            {upcoming ? <UpcomingTag /> : i.date && <span className={styles.meta}>{formatDates(i.date, i.endDate)}</span>}
            {sample && <span className={styles.sampleTag}>Sample</span>}
          </span>
          <span className={styles.itemTitle}>{i.title}</span>
          {upcoming && (i.venue || i.endDate) ? (
            <span className={styles.itemSummary}>{[formatDates(i.date, i.endDate), i.venue].filter(Boolean).join(" · ")}</span>
          ) : (
            i.summary && <span className={styles.itemSummary}>{i.summary}</span>
          )}
        </span>
      </span>
    </button>
  );
}

/** The item's first photo, else generated art from its title that claims nothing about how it looked. */
function Cover({ item, className }: { item: PulseItem; className: string }) {
  return item.images[0] ? (
    // eslint-disable-next-line @next/next/no-img-element -- local cached files, sized by CSS
    <img className={className} src={item.images[0]} alt="" loading="lazy" decoding="async" draggable={false} />
  ) : (
    <ProjectArt seed={item.id} title={item.title} className={className} />
  );
}

function DateBlock({ date }: { date: string }) {
  const { day, month } = dateBlock(date);
  return (
    <span className={styles.dateBlock} aria-hidden="true">
      <span className={styles.dateDay}>{day}</span>
      <span className={styles.dateMonth}>{month}</span>
    </span>
  );
}

function UpcomingTag() {
  return (
    <span className={styles.upcoming}>
      <span className={styles.upDot} aria-hidden="true" />
      Upcoming
    </span>
  );
}

const BEAT = "M0 12h38l6-9 8 18 7-14 5 5h56";

function PulseLine({ animate }: { animate: boolean }) {
  return (
    <svg className={`${styles.pulseLine} ${animate ? styles.pulseOn : ""}`} viewBox="0 0 120 24" aria-hidden="true">
      <path className={styles.trace} d={BEAT} />
      <path className={styles.glow} d={BEAT} />
    </svg>
  );
}

// ---------------------------------------------------------------- detail

function Detail({ item: i, upcoming, sample, onClose }: { item: PulseItem; upcoming: boolean; sample: boolean; onClose: () => void }) {
  const rich = isRich(i);
  const [shown, setShown] = useState(0); // which photo the gallery shows
  const when = formatDates(i.date, i.endDate);

  const head = (
    <header className={styles.detailHead}>
      <p className={styles.kicker}>
        {i.category}
        {i.featured ? " · Featured" : ""}
      </p>
      <h2 className={styles.detailTitle}>{i.title}</h2>
      <div className={styles.detailTags}>
        {upcoming && <UpcomingTag />}
        {sample && <span className={styles.sampleTag}>Sample content</span>}
      </div>
      {(when || i.venue) && (
        <dl className={styles.facts}>
          {when && (
            <div>
              <dt>{upcoming ? "When" : "Date"}</dt>
              <dd>{when}</dd>
            </div>
          )}
          {i.venue && (
            <div>
              <dt>Venue</dt>
              <dd>{i.venue}</dd>
            </div>
          )}
        </dl>
      )}
    </header>
  );

  const body = (
    <>
      {i.summary && <p className={styles.lede}>{i.summary}</p>}
      {i.details && (
        <section className={styles.block}>
          <h3>Details</h3>
          <p>{i.details}</p>
        </section>
      )}
      {i.outcomes && (
        <section className={styles.block}>
          <h3>Outcomes</h3>
          <p>{i.outcomes}</p>
        </section>
      )}
      {i.participants.length > 0 && (
        <section className={styles.block}>
          <h3>Participants</h3>
          <ul className={styles.people}>
            {i.participants.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>
      )}
      {(i.registration || i.links.length > 0) && (
        <section className={styles.block}>
          <h3>{i.registration ? "Register" : "Links"}</h3>
          {i.registration && <p className={styles.url}>{displayUrl(i.registration)}</p>}
          {i.links.map((l) => (
            <p key={l} className={styles.url}>
              {displayUrl(l)}
            </p>
          ))}
        </section>
      )}
    </>
  );

  const media = i.video ? (
    <video className={styles.detailMedia} src={i.video} poster={i.images[0]} controls playsInline preload="metadata" />
  ) : i.images.length > 0 ? (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- local cached files */}
      <img className={styles.detailMedia} src={i.images[shown]} alt="" />
      {i.images.length > 1 && (
        <div className={styles.thumbs}>
          {i.images.map((src, k) => (
            <button key={src} type="button" className={k === shown ? styles.thumbOn : ""} onClick={() => setShown(k)} aria-label={`Photo ${k + 1}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- local cached files */}
              <img src={src} alt="" />
            </button>
          ))}
        </div>
      )}
    </>
  ) : (
    <ProjectArt seed={i.id} title={i.title} className={styles.detailMedia} />
  );

  if (!rich) {
    return (
      <div className={styles.scrim} onClick={onClose}>
        <article
          className={styles.compact}
          role="dialog"
          aria-modal="true"
          aria-label={i.title}
          onClick={(e) => e.stopPropagation()}
        >
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
          <div className={styles.compactMedia}>{media}</div>
          <div className={styles.compactBody}>
            {head}
            {body}
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className={styles.full} role="dialog" aria-modal="true" aria-label={i.title}>
      <div className={styles.fullBar}>
        <button type="button" className={styles.barButton} onClick={onClose}>
          <CloseIcon />
          <span>Back to Pulse</span>
        </button>
      </div>
      <div className={styles.fullBody}>
        <div className={styles.fullGrid}>
          <div className={styles.fullHead}>{head}</div>
          <div className={styles.fullMain}>{media}</div>
          <div className={styles.fullSide}>{body}</div>
        </div>
      </div>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}
