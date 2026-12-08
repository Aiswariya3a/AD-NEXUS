/**
 * The AD NEXUS knowledge base (SPEC 5.3): the content the kiosk already publishes, read from the generated files in
 * public/content. Only verified, published records go in. Sample content never does. Rebuilt when a file changes.
 */
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import type { InnovationContent } from "../../innovation/content";
import type { PulseContent } from "../../pulse/content";
import type { SpaceContent } from "../../ad-space/content/types";
import { buildIndex, type Index, type KnowledgeDoc } from "./retrieve";

const CONTENT = join(process.cwd(), "public", "content");
const FILES = ["space.json", "innovation.json", "pulse.json"] as const;
const MAX_FIELD = 900; // long project texts are trimmed so several records fit in the model's context

const clip = (s: string | null | undefined) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length > MAX_FIELD ? `${t.slice(0, MAX_FIELD).replace(/\s+\S*$/, "")}…` : t;
};
/** "Label: value" lines, skipping empty values. */
const lines = (pairs: [string, string | number | null | undefined][]) =>
  pairs
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
    .map(([k, v]) => `${k}: ${typeof v === "string" ? clip(v) : v}`)
    .join("\n");

async function readJson<T>(name: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(join(CONTENT, name), "utf8")) as T;
  } catch {
    return null; // a missing or broken file leaves that part of the knowledge base empty, never invented
  }
}

export function docsFrom(space: SpaceContent | null, innovation: InnovationContent | null, pulse: PulseContent | null): KnowledgeDoc[] {
  const docs: KnowledgeDoc[] = [];
  const roomName = new Map((space?.rooms ?? []).map((r) => [r.id, r.name]));

  for (const r of space?.rooms ?? []) {
    const people = (space?.people ?? []).filter((p) => p.room === r.id).map((p) => p.name);
    docs.push({
      id: `room:${r.id}`,
      kind: "room",
      title: r.name,
      detail: r.type ?? "Room",
      text: lines([
        ["Room", r.name],
        ["Type", r.type],
        ["Purpose", r.purpose],
        ["Capacity", r.capacity],
        ["Used by", r.usedBy],
        ["People based here", people.join(", ")],
        ["Activities", r.activities.map((a) => [a.title, a.description, a.when].filter(Boolean).join(" - ")).join("; ")],
      ]),
    });
  }
  for (const p of space?.people ?? []) {
    docs.push({
      id: `person:${p.id}`,
      kind: "person",
      title: p.name,
      detail: [p.designation, p.room ? roomName.get(p.room) : null].filter(Boolean).join(" · ") || null,
      text: lines([
        ["Name", p.name],
        ["Role", p.designation],
        ["Team", p.team],
        ["Room", p.room ? roomName.get(p.room) : null],
        ["Expertise", p.expertise.join(", ")],
        ["About", p.bio],
        ["Refer to as", `${p.name.split(" ")[0]} (pronouns not recorded; use the name)`],
      ]),
    });
  }
  for (const p of innovation?.projects ?? []) {
    docs.push({
      id: `project:${p.id}`,
      kind: "project",
      title: p.title,
      detail: [p.teamId, p.domain].filter(Boolean).join(" · ") || null,
      text: lines([
        ["Student project", p.title],
        ["Team ID", p.teamId],
        ["Domain", p.domain],
        ["For", p.endUser],
        ["Problem", p.problem],
        ["Solution", p.solution],
        ["How it works", p.howItWorks],
        ["Value", p.value],
        ["Technologies", p.technologies.join(", ")],
        ["Outcomes", p.outcomes],
        ["Team", p.contributors.join(", ")],
      ]),
    });
  }
  for (const p of innovation?.publications ?? []) {
    docs.push({
      id: `publication:${p.id}`,
      kind: "publication",
      title: p.title,
      detail: [p.venue, p.year].filter(Boolean).join(" · ") || null,
      text: lines([
        ["Publication", p.title],
        ["Venue", p.venue],
        ["Year", p.year],
        ["Authors", p.authors.join(", ")],
        ["Abstract", p.abstract],
        ["Findings", p.findings],
      ]),
    });
  }
  if (pulse && !pulse.sample) {
    for (const i of pulse.items) {
      docs.push({
        id: `pulse:${i.id}`,
        kind: "pulse",
        title: i.title,
        detail: [i.category, i.date].filter(Boolean).join(" · ") || null,
        text: lines([
          ["Department activity", i.title],
          ["Category", i.category],
          ["Date", i.endDate ? `${i.date} to ${i.endDate}` : i.date],
          ["Venue", i.venue],
          ["Summary", i.summary],
          ["Details", i.details],
          ["Participants", i.participants.join(", ")],
          ["Outcomes", i.outcomes],
        ]),
      });
    }
  }
  return docs;
}

const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * Whole-department overviews, for questions that one record can't answer ("how many people work here?", "what are
 * students building?", "what's coming up?"). Built from the same published content; `today` decides what is upcoming.
 */
export function overviewsFrom(space: SpaceContent | null, innovation: InnovationContent | null, pulse: PulseContent | null, today: string) {
  const roomName = new Map((space?.rooms ?? []).map((r) => [r.id, r.name]));
  const people = space?.people ?? [];
  const projects = innovation?.projects ?? [];
  const rooms = space?.rooms ?? [];
  const items = pulse && !pulse.sample ? pulse.items.filter((i) => i.date) : [];
  const upcoming = items.filter((i) => (i.endDate ?? i.date!) >= today).sort((a, b) => a.date!.localeCompare(b.date!));
  const past = items.filter((i) => (i.endDate ?? i.date!) < today).sort((a, b) => b.date!.localeCompare(a.date!)).slice(0, 8);
  const event = (i: (typeof items)[number]) =>
    `- ${i.title} (${i.category}), ${i.endDate ? `${day(i.date!)} to ${day(i.endDate)}` : day(i.date!)}${i.venue ? `, ${i.venue}` : ""}`;

  const doc = (id: string, title: string, text: string): KnowledgeDoc => ({ id: `overview:${id}`, kind: "overview", title, detail: null, text });
  return {
    people: people.length
      ? doc(
          "people",
          "The AD team",
          [
            `Overview of the AD team: ${people.length} people.`,
            `By role: ${[...Map.groupBy(people, (p) => p.designation || "Role not listed")].map(([role, list]) => `${list.length} ${role}`).join(", ")}.`,
            ...people.map((p) => `- ${[p.name, p.designation, p.room ? roomName.get(p.room) : null].filter(Boolean).join(", ")}`),
            "(This is the department's staff. Students appear on their projects, not here.)",
          ].join("\n"),
        )
      : null,
    projects: projects.length
      ? doc("projects", "Student projects", [`Overview of student projects on the AD Innovation wall: ${projects.length} projects.`, ...projects.map((p) => `- ${p.title}`)].join("\n"))
      : null,
    rooms: rooms.length
      ? doc(
          "rooms",
          "Rooms on the AD floor",
          [
            `Overview of the AD floor: ${rooms.length} rooms.`,
            ...rooms.map((r) => `- ${[r.name, r.type, r.capacity ? `capacity ${r.capacity}` : null].filter(Boolean).join(", ")}`),
          ].join("\n"),
        )
      : null,
    events: doc(
      "events",
      "Department activities",
      items.length
        ? [
            `Overview of department activities on AD Pulse. Today is ${day(today)}.`,
            upcoming.length ? "Upcoming:" : "Upcoming: none listed.",
            ...upcoming.map(event),
            ...(past.length ? ["Recent:", ...past.map(event)] : []),
          ].join("\n")
        : "AD Pulse has no published department activities yet.",
    ),
  };
}

export type Overviews = ReturnType<typeof overviewsFrom>;

const ASKS: [keyof Overviews, RegExp][] = [
  ["people", /\b(people|staff|faculty|employees|engineers|everyone|ad team|the team|who works|who are|work here|work in)\b/i],
  ["projects", /\b(projects|innovations|prototypes|building|built|make|making)\b/i],
  ["rooms", /\b(rooms|spaces|floor|facilities|layout)\b/i],
  ["events", /\b(events?|activities|happening|coming up|upcoming|workshops?|schedule|hackathons?|buildathons?)\b/i],
];

/** The overviews a broad question needs, by the words it uses. */
export function overviewsFor(question: string, o: Overviews): KnowledgeDoc[] {
  return ASKS.filter(([, re]) => re.test(question))
    .map(([key]) => o[key])
    .filter((d): d is KnowledgeDoc => d !== null);
}

export interface Knowledge {
  docs: KnowledgeDoc[];
  index: Index;
  space: SpaceContent | null;
  innovation: InnovationContent | null;
  pulse: PulseContent | null;
}

let cache: { key: string; value: Knowledge } | null = null;

/** The current knowledge base; re-read only when a content file changed (the Pulse sheet sync rewrites one). */
export async function loadKnowledge(): Promise<Knowledge> {
  const key = (
    await Promise.all(FILES.map((f) => stat(join(CONTENT, f)).then((s) => `${f}:${s.mtimeMs}`, () => `${f}:none`)))
  ).join("|");
  if (cache?.key === key) return cache.value;
  const [space, innovation, pulse] = await Promise.all([
    readJson<SpaceContent>("space.json"),
    readJson<InnovationContent>("innovation.json"),
    readJson<PulseContent>("pulse.json"),
  ]);
  const docs = docsFrom(space, innovation, pulse);
  cache = { key, value: { docs, index: buildIndex(docs), space, innovation, pulse } };
  return cache.value;
}
