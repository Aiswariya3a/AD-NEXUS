// Builds the AD Space layer content (SPEC 8.4) from the master's fill-in files in data/ (kept out of git):
//   data/AD Space - rooms and activities.csv, data/AD Space - people.csv, and the team photo folder.
// Writes public/content/space.json and resized photos in public/content/people/. Generated; ignored by git.
//
//   npm run content:space                    build from the files and the saved GitHub profiles (offline)
//   npm run content:space -- --fetch-github  first read each public GitHub profile and save it to data/
//
// Rules: nothing is invented. Rows marked "no" are left out. Problems are listed, and the bad row is skipped. The
// output is written atomically: a run that fails leaves the last good content in place (SPEC 9.2).
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp"; // installed with Next.js (image optimisation); used here only to resize photos

const here = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(here, "../../../data");
const OUT = resolve(here, "../public/content");
const GEOMETRY = resolve(here, "../../../assets/geometry/ad-space.geometry.json");
const ROOMS_CSV = join(DATA, "AD Space - rooms and activities.csv");
const PEOPLE_CSV = join(DATA, "AD Space - people.csv");
const GITHUB_CACHE = join(DATA, "github-profiles.json");
const PHOTO_SIZE = 360; // px; shown at most ~180 CSS px on the 4K panel at 2x

const problems = [];
const note = (msg) => problems.push(msg);

// ---------------------------------------------------------------- CSV
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) rows.push([...row, cell]);
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim() !== ""));
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim().toLowerCase(), (r[i] ?? "").trim()])));
}

/** Value of the first column whose header starts with `prefix` (headers carry hints in brackets). */
const col = (row, prefix) => {
  const key = Object.keys(row).find((k) => k.startsWith(prefix));
  return key ? row[key] : "";
};
const yes = (v) => !/^no$/i.test(v.trim());
const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const titleCase = (s) =>
  s === s.toUpperCase() ? s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()) : s; // "REVATHI S" -> "Revathi S"
const list = (s) =>
  s
    .split(/[,;]/)
    .map((x) => x.trim())
    .filter(Boolean);

// ---------------------------------------------------------------- GitHub (public profiles only)
const githubUser = (url) => /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9-]+)\/?$/.exec(url ?? "")?.[1] ?? null;

async function fetchGithub(users) {
  const cache = existsSync(GITHUB_CACHE) ? JSON.parse(readFileSync(GITHUB_CACHE, "utf8")) : {};
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "ad-nexus-content-build" };
  for (const user of users) {
    try {
      const profile = await (await fetch(`https://api.github.com/users/${user}`, { headers })).json();
      if (!profile.login) throw new Error(profile.message ?? "no profile");
      const repos = await (
        await fetch(`https://api.github.com/users/${user}/repos?per_page=100&sort=pushed`, { headers })
      ).json();
      const own = Array.isArray(repos) ? repos.filter((r) => !r.fork) : [];
      const count = {};
      own.forEach((r) => r.language && (count[r.language] = (count[r.language] ?? 0) + 1));
      const topics = {};
      own.forEach((r) => (r.topics ?? []).forEach((t) => (topics[t] = (topics[t] ?? 0) + 1)));
      cache[user.toLowerCase()] = {
        login: profile.login,
        bio: profile.bio?.trim() || null,
        publicRepos: own.length,
        languages: Object.entries(count)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([l]) => l),
        topics: Object.entries(topics)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([t]) => t),
        fetchedAt: new Date().toISOString(),
      };
      console.log(`github: ${user} ok (${own.length} repos)`);
    } catch (e) {
      note(`GitHub profile ${user} could not be read (${e.message}); the last saved copy, if any, is kept`);
    }
  }
  writeFileSync(GITHUB_CACHE, JSON.stringify(cache, null, 2));
  return cache;
}

/** Languages then repository topics, without markup/notebook formats or case duplicates; at most eight. */
const NOT_EXPERTISE = new Set(["html", "css", "scss", "jupyter notebook", "dockerfile", "makefile", "batchfile", "procfile"]);
function githubExpertise(gh) {
  const seen = new Set();
  const out = [];
  for (const raw of [...gh.languages, ...gh.topics]) {
    const label = raw.includes("-") ? raw.replace(/-/g, " ") : raw;
    const key = label.toLowerCase();
    if (NOT_EXPERTISE.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out.slice(0, 8);
}

// ---------------------------------------------------------------- photos
function matchPhoto(folder, name) {
  if (!folder || !existsSync(folder)) return null;
  const files = readdirSync(folder).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
  const tokens = name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((t) => t.length >= 3); // skip initials
  const score = (f) => {
    const words = f.toLowerCase().split(/[^a-z]+/);
    // a whole-word match counts double, so "Sankar" prefers "Sankar Gnanasekar" over "Sankardayal"
    return tokens.reduce(
      (n, t) => n + (words.includes(t) ? 2 : words.some((w) => w.length >= 5 && (w.startsWith(t) || t.startsWith(w))) ? 1 : 0),
      0,
    );
  };
  const ranked = files.map((f) => [f, score(f)]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return null;
  if (ranked[1] && ranked[1][1] === ranked[0][1]) {
    note(`photo for ${name} is ambiguous (${ranked[0][0]} / ${ranked[1][0]}); none used`);
    return null;
  }
  return join(folder, ranked[0][0]);
}

// ---------------------------------------------------------------- build
async function main() {
  const fetch_ = process.argv.includes("--fetch-github");
  for (const f of [ROOMS_CSV, PEOPLE_CSV]) if (!existsSync(f)) throw new Error(`missing ${f}`);
  const geometry = JSON.parse(readFileSync(GEOMETRY, "utf8"));
  const roomIds = new Set(geometry.spaces.map((s) => s.id));
  const normaliseRoom = (v) => {
    const id = slug(v);
    return roomIds.has(id) ? id : null;
  };

  // rooms and activities
  const rooms = [];
  for (const r of parseCsv(readFileSync(ROOMS_CSV, "utf8"))) {
    const id = normaliseRoom(col(r, "room_id"));
    if (!id) {
      note(`room "${col(r, "room_id")}" is not a room in the geometry; skipped`);
      continue;
    }
    if (!yes(col(r, "show on kiosk"))) continue;
    const capacity = col(r, "max capacity");
    if (capacity && !/^\d+$/.test(capacity)) note(`room ${id}: capacity "${capacity}" is not a whole number; left out`);
    const activities = [1, 2, 3]
      .map((n) => ({
        title: col(r, `activity ${n} title`),
        description: col(r, `activity ${n} description`) || null,
        when: col(r, `activity ${n} when`) || null,
      }))
      .filter((a) => a.title);
    rooms.push({
      id,
      name: col(r, "room name") || id,
      type: col(r, "room type") || null,
      purpose: col(r, "purpose") || null,
      capacity: /^\d+$/.test(capacity) ? Number(capacity) : null,
      usedBy: col(r, "who uses it") || null,
      activities,
    });
  }

  // people
  const peopleRows = parseCsv(readFileSync(PEOPLE_CSV, "utf8")).filter((r) => col(r, "name") && yes(col(r, "show on kiosk")));
  const users = peopleRows.map((r) => githubUser(col(r, "github profile"))).filter(Boolean);
  const github = fetch_
    ? await fetchGithub(users)
    : existsSync(GITHUB_CACHE)
      ? JSON.parse(readFileSync(GITHUB_CACHE, "utf8"))
      : {};

  const tmp = `${OUT}.tmp`;
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(join(tmp, "people"), { recursive: true });

  const people = [];
  for (const r of peopleRows) {
    const name = titleCase(col(r, "name"));
    const id = slug(name);
    const room = normaliseRoom(col(r, "room_id"));
    if (!room) note(`${name}: room "${col(r, "room_id")}" is not a room in the geometry; shown without a room`);
    const ghUrl = col(r, "github profile");
    const user = githubUser(ghUrl);
    if (ghUrl && !user) note(`${name}: "${ghUrl}" is not a GitHub profile address; typed expertise used`);
    const gh = user ? github[user.toLowerCase()] : null;
    if (user && !gh) note(`${name}: GitHub profile not fetched yet (run with --fetch-github); typed expertise used`);
    const fromGithub = gh && (gh.bio || gh.languages.length || gh.topics.length);
    let photo = null;
    const src = matchPhoto(col(r, "photo file"), col(r, "name"));
    if (src) {
      await sharp(src).rotate().resize(PHOTO_SIZE, PHOTO_SIZE, { fit: "cover", position: "attention" }).webp({ quality: 82 }).toFile(join(tmp, "people", `${id}.webp`));
      photo = `/content/people/${id}.webp`;
      console.log(`photo: ${name} <- ${src.split(/[\\/]/).pop()}`);
    } else note(`${name}: no photo found; a placeholder is shown`);
    people.push({
      id,
      name,
      team: col(r, "team") || null,
      designation: col(r, "designation") || null,
      room,
      photo,
      // GitHub replaces the typed expertise (user, 2026-12-06); the typed list is kept only when GitHub has nothing
      expertise: fromGithub ? githubExpertise(gh) : list(col(r, "expertise")),
      bio: fromGithub ? gh.bio : null,
      github: gh ? { login: gh.login, publicRepos: gh.publicRepos, fetchedAt: gh.fetchedAt } : null,
      expertiseSource: fromGithub ? "github" : "typed",
    });
  }

  const content = { version: 1, builtAt: new Date().toISOString(), rooms, people };
  writeFileSync(join(tmp, "space.json"), JSON.stringify(content, null, 2));
  rmSync(OUT, { recursive: true, force: true });
  renameSync(tmp, OUT);

  console.log(`content: ${rooms.length} rooms, ${people.length} people -> ${OUT}`);
  if (problems.length) console.log(`\n${problems.length} note(s):\n - ${problems.join("\n - ")}`);
}

main().catch((e) => {
  console.error(`content build failed, the last good content is kept: ${e.message}`);
  process.exit(1);
});
