// Builds the AD Innovation wall content (SPEC 7) from the master's curated files in data/ (kept out of git):
//   data/AD Innovation - projects.csv, data/AD Innovation - publications.csv
// Writes public/content/innovation.json (generated; ignored by git).
//
//   npm run content:innovation
//
// Rules (SPEC 7.2, 7.4, 9.3):
// - Only projects marked "yes" are shown. The master sets featured status and order.
// - Only fields with content are shown. A demo appears only when the master supplied a link.
// - Publications appear only when marked published.
// - Problems are listed and the bad row is skipped. Output is atomic: a failed run keeps the last good content.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { col, isYes, list, parseCsv, slug, titleCase } from "./lib/csv.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(here, "../../../data");
const CONTENT = resolve(here, "../public/content");
const OUT_JSON = join(CONTENT, "innovation.json");
const OUT_MEDIA = join(CONTENT, "innovation");
const PROJECTS_CSV = join(DATA, "AD Innovation - projects.csv");
const PUBLICATIONS_CSV = join(DATA, "AD Innovation - publications.csv");
const VIDEO_DIR = join(DATA, "project-videos"); // the downloaded demo videos, any sub-folders, original file names
const MEDIA_CACHE = join(DATA, ".innovation-media"); // encoded stills and clips, reused while the source is unchanged
// showcase films made for projects whose upload does not show the work well (data/showcase, HyperFrames);
// a render named after the team (p-2025-29-ad-001.mp4) replaces that team's upload
const SHOWCASE_DIR = join(DATA, "showcase", "renders");
const MEDIA_VERSION = "v2"; // bump when the encoding changes, so cached files are made again

const problems = [];
const note = (msg) => problems.push(msg);
const text = (v) => (v ?? "").replace(/\s+/g, " ").trim() || null;
const url = (v, what, who) => {
  const s = (v ?? "").trim();
  if (!s) return null;
  if (/^https?:\/\/\S+$/i.test(s)) return s;
  note(`${who}: ${what} "${s}" is not a web address; left out`);
  return null;
};

/** Only a public code host counts as the project's code; Drive or Docs links are private files, not code. */
const codeUrl = (v, who) => {
  const s = url(v, "GitHub repository", who);
  if (s && !/^https?:\/\/(www\.)?(github|gitlab)\.com\/[^/\s]+\/[^/\s]+/i.test(s)) {
    note(`${who}: "${s.slice(0, 60)}…" is not a GitHub repository; left out`);
    return null;
  }
  return s;
};

// ---------------------------------------------------------------- video -> still, loop and demo (ffmpeg)
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
let ffmpegOk = null;
const hasFfmpeg = () => {
  if (ffmpegOk === null) {
    try {
      execFileSync(FFMPEG, ["-version"], { stdio: "ignore" });
      ffmpegOk = true;
    } catch {
      ffmpegOk = false;
      note(`ffmpeg was not found (set FFMPEG to its path); videos are left out and generated art is shown`);
    }
  }
  return ffmpegOk;
};

let videoIndex = null;
function findVideo(fileName) {
  if (!videoIndex) {
    videoIndex = new Map();
    const walk = (dir) => {
      if (!existsSync(dir)) return;
      for (const f of readdirSync(dir, { withFileTypes: true })) {
        if (f.isDirectory()) walk(join(dir, f.name));
        else videoIndex.set(f.name.toLowerCase(), join(dir, f.name));
      }
    };
    walk(VIDEO_DIR);
  }
  return videoIndex.get(fileName.toLowerCase()) ?? null;
}

/**
 * Every picture on the wall is 16:9. A source of another shape is fitted inside the frame over a blurred,
 * darkened copy of itself (no black bars); one already within 3% of 16:9 is scaled and cropped to fill.
 */
const fit169 = (w, h) =>
  `split[a][b];[a]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=28:2,eq=brightness=-0.22:saturation=1.15[bg];` +
  `[b]scale=${w}:${h}:force_original_aspect_ratio=decrease,setsar=1[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1`;

function encodeMedia(src, id, outDir, who, showcase = false) {
  if (!hasFfmpeg()) return { image: null, loop: null, video: null };
  mkdirSync(MEDIA_CACHE, { recursive: true });
  const stamp = statSync(src).mtimeMs;
  const fresh = (f) => existsSync(f) && statSync(f).mtimeMs >= stamp;
  const c = join(MEDIA_CACHE, `${id}.${MEDIA_VERSION}`);
  const out = { image: `${c}.jpg`, loop: `${c}-loop.mp4`, video: `${c}.mp4` };
  const run = (args) => execFileSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "ignore", "pipe"] });
  try {
    let seconds = 0;
    try {
      const probe = execFileSync(FFMPEG.replace(/ffmpeg(\.exe)?$/i, "ffprobe$1"), ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]);
      seconds = parseFloat(String(probe)) || 0;
    } catch {
      /* no duration: treated as a still picture below */
    }
    // some uploads are a single picture saved as .mp4: it has no duration, so it becomes the still only
    if (!seconds) {
      if (!fresh(out.image)) run(["-i", src, "-filter_complex", fit169(1280, 720), "-frames:v", "1", "-q:v", "3", "-pix_fmt", "yuvj420p", out.image]);
      note(`${who}: the upload is a still picture, not a video; it is shown as the cover`);
      copyFileSync(out.image, join(outDir, `${id}.jpg`));
      return { image: `/content/innovation/${id}.jpg`, loop: null, video: null };
    }
    // a showcase film opens on its hero frame and its loop is its opening; an upload is sampled past its title cards
    const stillAt = (showcase ? Math.min(0.85, seconds) : seconds * 0.3).toFixed(1);
    const loopAt = (showcase ? 0 : seconds * 0.35).toFixed(1);
    // a representative still from past the opening title cards
    if (!fresh(out.image))
      run(["-ss", stillAt, "-i", src, "-filter_complex", `${showcase ? "null" : "thumbnail=90"},${fit169(1280, 720)}`, "-frames:v", "1", "-q:v", "3", "-pix_fmt", "yuvj420p", out.image]);
    // a short silent loop for featured cards
    if (!fresh(out.loop))
      run(["-ss", loopAt, "-t", "7", "-i", src, "-an", "-filter_complex", `fps=24,${fit169(960, 540)}`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out.loop]);
    // the full demo for the presentation, at most 1080p
    if (!fresh(out.video))
      run(["-i", src, "-filter_complex", fit169(1920, 1080), "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", out.video]);
  } catch (e) {
    note(`${who}: the video could not be processed (${String(e.stderr ?? e.message).trim().slice(0, 120)}); generated art is shown`);
    return { image: null, loop: null, video: null };
  }
  copyFileSync(out.image, join(outDir, `${id}.jpg`));
  copyFileSync(out.loop, join(outDir, `${id}-loop.mp4`));
  copyFileSync(out.video, join(outDir, `${id}.mp4`));
  return { image: `/content/innovation/${id}.jpg`, loop: `/content/innovation/${id}-loop.mp4`, video: `/content/innovation/${id}.mp4` };
}

function main() {
  if (!existsSync(PROJECTS_CSV)) throw new Error(`missing ${PROJECTS_CSV}`);
  const tmpMedia = `${OUT_MEDIA}.tmp`;
  rmSync(tmpMedia, { recursive: true, force: true });
  mkdirSync(tmpMedia, { recursive: true });

  const projects = [];
  const seen = new Set();
  for (const r of parseCsv(readFileSync(PROJECTS_CSV, "utf8"))) {
    const teamId = col(r, "team_id");
    if (!isYes(col(r, "show on wall"))) continue;
    const title = text(col(r, "title"));
    if (!teamId || !title) {
      note(`a row marked "show" has no team ID or title; skipped`);
      continue;
    }
    if (seen.has(teamId)) {
      note(`${teamId} appears twice; the second row is skipped`);
      continue;
    }
    seen.add(teamId);
    const order = col(r, "order");
    if (order && !/^\d+$/.test(order)) note(`${teamId}: order "${order}" is not a whole number; ignored`);

    // the demo video: a file named in "video file", else the SharePoint upload found by name in data/project-videos
    let media = { image: null, loop: null, video: null };
    const named = col(r, "video file");
    const uploaded = col(r, "demo video on sharepoint");
    const showcase = join(SHOWCASE_DIR, `${slug(teamId)}.mp4`);
    const hasShowcase = existsSync(showcase);
    const source = hasShowcase ? showcase : named ? (existsSync(named) ? named : null) : uploaded ? findVideo(uploaded) : null;
    if (named && !hasShowcase && !source) note(`${teamId}: video "${named}" was not found; left out`);
    if (source) media = encodeMedia(source, slug(teamId), tmpMedia, teamId, hasShowcase);

    projects.push({
      id: slug(teamId),
      teamId,
      title,
      featured: isYes(col(r, "featured")),
      order: /^\d+$/.test(order) ? Number(order) : null,
      domain: text(col(r, "domain")),
      endUser: text(col(r, "end user").replace(/^\s*(role:\s*)?(the\s+)?(primary\s+)?end[\s-]*users?\s*(include|are|is)?\s*[:\-–]?\s*/i, "")),
      problem: text(col(r, "problem")),
      solution: text(col(r, "solution")),
      howItWorks: text(col(r, "how it works")),
      value: text(col(r, "value")),
      technologies: list(col(r, "technologies"), /,/),
      outcomes: text(col(r, "outcomes")),
      contributors: list(col(r, "contributors"), /;/).map(titleCase),
      github: codeUrl(col(r, "github repository"), teamId),
      demo: url(col(r, "demo link"), "demo link", teamId), // shown only because the master supplied it as verified
      ...media,
    });
  }
  // the master's order first, then featured projects, then by team ID
  projects.sort(
    (a, b) =>
      (a.order ?? Infinity) - (b.order ?? Infinity) || Number(b.featured) - Number(a.featured) || a.teamId.localeCompare(b.teamId),
  );

  const publications = [];
  if (existsSync(PUBLICATIONS_CSV)) {
    for (const r of parseCsv(readFileSync(PUBLICATIONS_CSV, "utf8"))) {
      if (!isYes(col(r, "published"))) continue; // in-progress papers are never shown (user, 2026-12-06)
      const id = col(r, "paper_id");
      const title = text(col(r, "title"));
      const venue = text(col(r, "venue"));
      if (!title || !venue) {
        note(`publication ${id}: marked published but has no title or venue; skipped`);
        continue;
      }
      publications.push({
        id: slug(id || title),
        title,
        teamId: text(col(r, "team_id")),
        venue,
        year: text(col(r, "year")),
        abstract: text(col(r, "abstract")),
        methodology: text(col(r, "methodology")),
        findings: text(col(r, "findings")),
        link: url(col(r, "link"), "link", id),
        authors: list(col(r, "authors"), /;/).map(titleCase),
      });
    }
  }

  const content = { version: 1, builtAt: new Date().toISOString(), projects, publications };
  mkdirSync(CONTENT, { recursive: true });
  writeFileSync(`${OUT_JSON}.tmp`, JSON.stringify(content, null, 2));
  rmSync(OUT_MEDIA, { recursive: true, force: true });
  renameSync(tmpMedia, OUT_MEDIA);
  renameSync(`${OUT_JSON}.tmp`, OUT_JSON);

  const featured = projects.filter((p) => p.featured).length;
  const withVideo = projects.filter((p) => p.video).length;
  if (withVideo < projects.length)
    note(`${projects.length - withVideo} of ${projects.length} shown projects have no demo video yet (put the downloads in data/project-videos)`);
  console.log(`content: ${projects.length} projects (${featured} featured), ${publications.length} publications -> ${OUT_JSON}`);
  if (problems.length) console.log(`\n${problems.length} note(s):\n - ${problems.join("\n - ")}`);
}

try {
  main();
} catch (e) {
  console.error(`content build failed, the last good content is kept: ${e.message}`);
  process.exit(1);
}
