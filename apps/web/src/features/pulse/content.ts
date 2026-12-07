/** AD Pulse content (SPEC 6), built by scripts/build-pulse-content.mjs into public/content/pulse.json. */
export interface PulseItem {
  id: string;
  featured: boolean;
  category: string;
  title: string;
  /** yyyy-mm-dd; null when the master gave no date */
  date: string | null;
  endDate: string | null;
  venue: string | null;
  summary: string | null;
  details: string | null;
  participants: string[];
  outcomes: string | null;
  images: string[];
  video: string | null;
  links: string[];
  registration: string | null;
}

export interface PulseContent {
  version: 1;
  builtAt: string;
  /** true while the wall shows the committed sample file instead of the master's content */
  sample: boolean;
  categoryOrder: string[];
  items: PulseItem[];
}

export const EMPTY_PULSE: PulseContent = { version: 1, builtAt: "", sample: false, categoryOrder: [], items: [] };

/**
 * Loads the wall content, fresh on every visit: the five-minute sheet sync rewrites it while the kiosk runs.
 * Missing or malformed content shows an honest empty wall, never invented items.
 */
export function loadPulse(): Promise<PulseContent> {
  return fetch("/content/pulse.json", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : EMPTY_PULSE))
    .then((d: PulseContent) => (d && d.version === 1 && Array.isArray(d.items) ? d : EMPTY_PULSE))
    .catch(() => EMPTY_PULSE);
}

/** Today as yyyy-mm-dd in the kiosk's own time zone. */
export function localDay(now: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** An item is upcoming while its last day (the end date, else the date) is today or later. */
export const isUpcoming = (item: PulseItem, today: string) => {
  const last = item.endDate ?? item.date;
  return last !== null && last >= today;
};

/** Newest first; items without a date go last, then by title so the order is stable. */
const newestFirst = (a: PulseItem, b: PulseItem) =>
  (b.date ?? "").localeCompare(a.date ?? "") || a.title.localeCompare(b.title);

export interface Band {
  category: string;
  items: PulseItem[];
}

/**
 * The wall's layout (SPEC 6.2): featured items first, then the others grouped by category and sorted newest first
 * within each one. Categories follow the provisional order, then any others alphabetically.
 */
export function arrange(items: PulseItem[], categoryOrder: string[]): { featured: PulseItem[]; bands: Band[] } {
  const featured = items.filter((i) => i.featured).sort(newestFirst);
  const byCategory = new Map<string, PulseItem[]>();
  for (const i of items) {
    if (i.featured) continue;
    byCategory.set(i.category, [...(byCategory.get(i.category) ?? []), i]);
  }
  const rank = (c: string) => {
    const r = categoryOrder.indexOf(c);
    return r === -1 ? categoryOrder.length : r;
  };
  const bands = [...byCategory.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([category, list]) => ({ category, items: list.sort(newestFirst) }));
  return { featured, bands };
}

/** How much the item has to show: a small update opens a compact card, a major one the full-screen view (SPEC 6.4). */
export const isRich = (i: PulseItem) =>
  i.images.length > 1 || i.video !== null || i.participants.length > 0 || i.outcomes !== null || (i.details?.length ?? 0) > 240;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parts = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return { y, m: MONTHS[m - 1], d: day };
};

/** "16 Jan 2027", "6–7 Feb 2027", "30 Nov – 2 Dec 2026", "30 Dec 2026 – 2 Jan 2027". */
export function formatDates(date: string | null, end: string | null = null): string | null {
  if (!date) return null;
  const a = parts(date);
  if (!end || end === date) return `${a.d} ${a.m} ${a.y}`;
  const b = parts(end);
  if (a.y !== b.y) return `${a.d} ${a.m} ${a.y} – ${b.d} ${b.m} ${b.y}`;
  if (a.m !== b.m) return `${a.d} ${a.m} – ${b.d} ${b.m} ${b.y}`;
  return `${a.d}–${b.d} ${a.m} ${a.y}`;
}

/** The big day-and-month block on an upcoming event. */
export const dateBlock = (date: string) => {
  const { d, m } = parts(date);
  return { day: String(d), month: m };
};

/** A web address shown as text: links are not followed on the kiosk, so visitors note them instead. */
export const displayUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
