// Builds the AD Pulse wall content (SPEC 6) from the master's content sheet. Sources, first available wins:
//   1. the Google Sheet: PULSE_SHEET_CSV in apps/web/.env.local, the CSV export address of its Items tab
//      (https://docs.google.com/spreadsheets/d/<id>/export?format=csv&gid=<Items tab gid>). Each good read is
//      saved as data/AD Pulse - items.csv, so the kiosk keeps the last good copy when it is offline (SPEC 9.2, 10.1);
//   2. data/AD Pulse - items.csv: that saved copy, or a CSV exported by hand (kept out of git);
//   3. the committed sample, scripts/samples/AD Pulse - items (sample).csv. The output is then marked
//      `sample: true` and the wall labels everything as sample content (SPEC 9.3).
// Photos and videos come from data/pulse-media/. Writes public/content/pulse.json and public/content/pulse/
// (generated; ignored by git).
//
//   npm run content:pulse          build once
//   npm run content:pulse:watch    re-read the sheet every five minutes (SPEC 6.5); rebuild when it changed
//
// Rules (SPEC 6.2-6.5, 9.3):
// - Only rows marked "yes" in "show" appear. The master marks featured items.
// - The column layout and the category list are a proposal: both are still open decisions (SPEC 6.5, 15).
// - Only fields with content are kept. Links are kept only when they are web addresses.
// - Whether an event is upcoming is decided on the wall from today's date, so it never goes stale.
// - Problems are listed and the bad row is skipped. Output is atomic: a failed run keeps the last good content.
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { col, isYes, list, parseCsv, slug, titleCase } from "./lib/csv.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(here, "../../../data");
const CONTENT = resolve(here, "../public/content");
const OUT_JSON = join(CONTENT, "pulse.json");
const OUT_MEDIA = join(CONTENT, "pulse");
const ITEMS_CSV = join(DATA, "AD Pulse - items.csv");
const SAMPLE_CSV = join(here, "samples", "AD Pulse - items (sample).csv");
const MEDIA_DIR = join(DATA, "pulse-media");
const SHEET_CSV = process.env.PULSE_SHEET_CSV?.trim() || null; // the Items tab's CSV export address
const SYNC_MS = 5 * 60 * 1000;

// Provisional band order; categories outside it still appear, after these, in alphabetical order.
export const CATEGORY_ORDER = [
  "Achievements",
  "Student accomplishments",
  "Hackathons",
  "Competitions",
  "Events",
  "Workshops",
  "Milestones",
  "Highlights",
];

const IMAGE = /\.(jpe?g|png|webp|avif)$/i;
const VIDEO = /\.(mp4|webm)$/i;

let problems = [];
const note = (msg) => problems.push(msg);
const text = (v) => (v ?? "").replace(/\s+/g, " ").trim() || null;
const url = (v, what, who) => {
  const s = (v ?? "").trim();
  if (!s) return null;
  if (/^https?:\/\/\S+$/i.test(s)) return s;
  note(`${who}: ${what} "${s}" is not a web address; left out`);
  return null;
};
const date = (v, what, who) => {
  const s = (v ?? "").trim();
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  const d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]) return s;
  note(`${who}: ${what} "${s}" is not a date written as yyyy-mm-dd; left out`);
  return null;
};
const category = (v) => {
  const s = text(v);
  if (!s) return null;
  return CATEGORY_ORDER.find((c) => c.toLowerCase() === s.toLowerCase()) ?? s;
};

/** Copies one media file from data/pulse-media into the output; a missing or unknown file is noted and left out. */
function media(file, kind, id, n, outDir) {
  const ok = kind === "image" ? IMAGE : VIDEO;
  const src = join(MEDIA_DIR, basename(file)); // only files inside data/pulse-media
  if (!ok.test(file)) {
    note(`${id}: "${file}" is not ${kind === "image" ? "a JPEG, PNG, WebP or AVIF picture" : "an MP4 or WebM video"}; left out`);
    return null;
  }
  if (!existsSync(src)) {
    note(`${id}: ${kind} "${file}" was not found in data/pulse-media; left out`);
    return null;
  }
  const name = `${slug(id)}-${n}${extname(file).toLowerCase()}`;
  copyFileSync(src, join(outDir, name));
  return `/content/pulse/${name}`;
}

/** Reads the sheet's Items tab. Anything but a CSV with the expected columns is a failed read. */
async function readSheet() {
  if (!/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+\/export\?format=csv&gid=\d+$/.test(SHEET_CSV))
    throw new Error("PULSE_SHEET_CSV is not a Google Sheets CSV export address (…/export?format=csv&gid=…)");
  const res = await fetch(SHEET_CSV, { signal: AbortSignal.timeout(20_000), redirect: "follow" });
  if (!res.ok) throw new Error(`the sheet answered ${res.status}`);
  if (!(res.headers.get("content-type") ?? "").includes("text/csv"))
    throw new Error("the sheet did not return a CSV; is it shared so that anyone with the link can view?");
  const text = await res.text();
  const header = Object.keys(parseCsv(`${text}\n`)[0] ?? {});
  for (const need of ["item_id", "show", "category", "title"])
    if (!header.some((h) => h.startsWith(need))) throw new Error(`the sheet has no "${need}" column; was the header row changed?`);
  return text;
}

/** Picks the source: the sheet when configured and reachable, else the saved copy, else the sample. */
async function source() {
  if (SHEET_CSV) {
    try {
      const text = await readSheet();
      mkdirSync(DATA, { recursive: true });
      writeFileSync(`${ITEMS_CSV}.tmp`, text);
      renameSync(`${ITEMS_CSV}.tmp`, ITEMS_CSV); // the last good copy, for offline use
      return { text, from: "the Google Sheet", sample: false };
    } catch (e) {
      if (!existsSync(ITEMS_CSV)) throw new Error(`could not read the Google Sheet (${e.message}) and there is no saved copy`);
      console.warn(`${stamp()} could not read the Google Sheet (${e.message}); using the last saved copy`);
    }
  }
  if (existsSync(ITEMS_CSV)) return { text: readFileSync(ITEMS_CSV, "utf8"), from: "the saved copy (data/AD Pulse - items.csv)", sample: false };
  return { text: readFileSync(SAMPLE_CSV, "utf8"), from: "the SAMPLE file", sample: true };
}

function build({ text: csv, from, sample }) {
  problems = [];
  const tmpMedia = `${OUT_MEDIA}.tmp`;
  rmSync(tmpMedia, { recursive: true, force: true });
  mkdirSync(tmpMedia, { recursive: true });

  const items = [];
  const seen = new Set();
  for (const r of parseCsv(csv)) {
    const id = col(r, "item_id");
    if (!isYes(col(r, "show"))) continue;
    const title = text(col(r, "title"));
    const cat = category(col(r, "category"));
    if (!id || !title || !cat) {
      note(`${id || "a row"}: marked "show" but has no item ID, title or category; skipped`);
      continue;
    }
    if (seen.has(id)) {
      note(`${id} appears twice; the second row is skipped`);
      continue;
    }
    seen.add(id);
    if (!CATEGORY_ORDER.includes(cat)) note(`${id}: category "${cat}" is not in the provisional list; shown after the others`);

    const start = date(col(r, "date"), "date", id);
    let end = date(col(r, "end date"), "end date", id);
    if (end && start && end < start) {
      note(`${id}: the end date is before the date; end date left out`);
      end = null;
    }
    if (!start) note(`${id}: no date, so it is placed last in its category`);

    const images = list(col(r, "images"), /;/)
      .map((f, i) => media(f, "image", id, i + 1, tmpMedia))
      .filter(Boolean);
    const videoFile = col(r, "video");
    items.push({
      id: slug(id),
      featured: isYes(col(r, "featured")),
      category: cat,
      title,
      date: start,
      endDate: end,
      venue: text(col(r, "venue")),
      summary: text(col(r, "summary")),
      details: text(col(r, "details")),
      participants: list(col(r, "participants"), /;/).map(titleCase),
      outcomes: text(col(r, "outcomes")),
      images,
      video: videoFile ? media(videoFile, "video", id, "video", tmpMedia) : null,
      links: list(col(r, "links"), /;/)
        .map((l) => url(l, "link", id))
        .filter(Boolean),
      registration: url(col(r, "registration link"), "registration link", id),
    });
  }

  const content = { version: 1, builtAt: new Date().toISOString(), sample, categoryOrder: CATEGORY_ORDER, items };
  mkdirSync(CONTENT, { recursive: true });
  writeFileSync(`${OUT_JSON}.tmp`, JSON.stringify(content, null, 2));
  rmSync(OUT_MEDIA, { recursive: true, force: true });
  renameSync(tmpMedia, OUT_MEDIA);
  renameSync(`${OUT_JSON}.tmp`, OUT_JSON);

  const featured = items.filter((i) => i.featured).length;
  console.log(`${stamp()} content: ${items.length} items (${featured} featured) from ${from} -> ${OUT_JSON}`);
  if (sample) console.log("   (sample content: set PULSE_SHEET_CSV in .env.local or add data/AD Pulse - items.csv for real content)");
  if (problems.length) console.log(`\n${problems.length} note(s):\n - ${problems.join("\n - ")}`);
}

const stamp = () => new Date().toLocaleString();

if (process.argv.includes("--watch")) {
  // the five-minute sync: rebuild only when the sheet changed; a failed read keeps the content as it is
  let last = null;
  const sync = async () => {
    try {
      const src = await source();
      if (src.text === last) return;
      build(src);
      last = src.text;
    } catch (e) {
      console.error(`${stamp()} sync failed, the last good content is kept: ${e.message}`);
    }
  };
  console.log(`syncing AD Pulse every ${SYNC_MS / 60000} minutes; stop with Ctrl+C`);
  await sync();
  setInterval(sync, SYNC_MS);
} else {
  try {
    build(await source());
  } catch (e) {
    console.error(`content build failed, the last good content is kept: ${e.message}`);
    process.exitCode = 1; // not process.exit(): let the closing network request finish first
  }
}
