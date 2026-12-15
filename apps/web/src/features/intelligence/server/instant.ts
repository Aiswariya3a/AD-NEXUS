/**
 * Prepared answers for the questions visitors ask most: greetings, what the kiosk can do, the team, the projects,
 * events, rooms, and "who is / what is / where is" one of them. Written from the same published records as
 * everything else, so they are exact, cited, instant and identical every time; anything else goes to the model.
 */
import type { Person, RoomContent } from "../../ad-space/content/types";
import type { Project } from "../../innovation/content";
import type { PulseItem } from "../../pulse/content";
import type { Knowledge } from "./knowledge";
import { overviewsFrom } from "./knowledge";
import type { KnowledgeDoc } from "./retrieve";

export interface Instant {
  text: string;
  docs: KnowledgeDoc[];
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const has = (q: string, phrase: string) => phrase.length > 0 && ` ${q} `.includes(` ${norm(phrase)} `);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dates = (i: PulseItem) => (i.date ? (i.endDate && i.endDate !== i.date ? `${day(i.date)} to ${day(i.endDate)}` : day(i.date)) : null);
const article = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");

/** The first sentence of a long text, kept short enough to read on screen and say aloud. */
function lead(text: string | null | undefined, max = 240): string | null {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (!t) return null;
  const first = t.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? t;
  if (first.length <= max) return first;
  const cut = first.slice(0, max);
  const at = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf("; "));
  return `${(at > max / 2 ? cut.slice(0, at) : cut.slice(0, cut.lastIndexOf(" "))).trim()}…`;
}
/** "CivicStruct – Government Infrastructure Safety Monitoring" is called "CivicStruct" in conversation. */
const shortTitle = (title: string) => title.split(/\s+[-–—:(]\s*|\s*\(/)[0].trim();

/** A stable choice among phrasings, so answers don't all open the same way. */
const pick = (options: string[], seed: string) => options[[...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % options.length];

const GREETING = /^(hi+|hello+|hey+|hai+|good (morning|afternoon|evening|day)|greetings|namaste|vanakkam)( there| ad intelligence| everyone)?$/;
const THANKS = /^((ok|okay|great|awesome|cool|nice)? ?(thanks|thank you|thank u|thx|ty)( so much| a lot| very much)?( ad intelligence)?|that'?s (great|helpful|nice|cool)|bye|goodbye)$/;
const CAPABILITIES = /\b(what can you do|what do you do|who are you|what are you|how can you help|what is this kiosk|what is ad nexus|what is this|what can i ask|help me)\b/;
const HEAD = /\b(who is the head|who are the heads|who heads|heads? of (the )?(ad|department|lab|team)|hod|who leads|who is in charge|leadership)\b/;
const PEOPLE = /\b(how many people|how many staff|who works|who work|who are the (staff|team|people|engineers|faculty)|the ad team|team members|staff members|faculty members|people (in|at) the (lab|department)|meet the team)\b/;
const PROJECTS = /\b(how many projects|what projects|which projects|student projects|list (of )?(the )?projects|what are (the )?students (building|making|working on|doing)|what do (the )?students (build|make|work on)|what are students building here|innovation wall|projects here|the projects|all (the )?projects|your projects|any projects)\b/;
const EVENTS = /\b(events?|upcoming|coming up|what'?s happening|happening (here|this week|this month|soon)|activities|workshops?|hackathons?|what'?s on)\b/;
const ROOMS = /\b(how many rooms|what rooms|which rooms|rooms (are there|here|on the floor)|the rooms|spaces (are there|here)|floor layout|the floor|facilities)\b/;
const ASKS_ABOUT = /^(who is|who's|whos|tell me about|tell me more about|what is|what's|whats|where is|where's|wheres|about|show me|info on|information (on|about)|explain|describe|what happens (in|at)|what goes on (in|at)|what is done (in|at))\b/;

export function instantAnswer(question: string, k: Knowledge, today: string): Instant | null {
  const q = norm(question).replace(/^(ok|okay|so|and|hey|please|can you|could you)\s+/, "").replace(/\s+please$/, "");
  if (!q) return null;
  const doc = (id: string) => k.docs.find((d) => d.id === id) ?? null;
  const o = overviewsFrom(k.space, k.innovation, k.pulse, today);
  const people = k.space?.people ?? [];
  const rooms = k.space?.rooms ?? [];
  const projects = k.innovation?.projects ?? [];
  const items = k.pulse && !k.pulse.sample ? k.pulse.items : [];
  const roomName = new Map(rooms.map((r) => [r.id, r.name]));

  if (GREETING.test(q))
    return {
      text: pick(
        [
          "Hello, and welcome to AD NEXUS! I can tell you about the AD lab's people, rooms, student projects and events, or answer your questions on AI and data science. What would you like to know?",
          "Hi there, welcome! I'm AD Intelligence. Ask me about the lab's projects, the team, what's coming up, or anything in AI and data science.",
        ],
        q,
      ),
      docs: [],
    };
  if (THANKS.test(q))
    return { text: /bye/.test(q) ? "Thanks for stopping by. Enjoy the rest of your visit!" : "You're welcome! Is there anything else you'd like to know about the lab?", docs: [] };
  if (CAPABILITIES.test(q))
    return {
      text: [
        "I'm AD Intelligence, the guide to the AI & Data Science lab. I can help you with:",
        "- **The team**: who works here and what they specialise in",
        `- **Student projects**: ${projects.length ? `${projects.length} projects on the AD Innovation wall, many with demo films` : "the projects on the AD Innovation wall"}`,
        "- **Events**: what's coming up and what has happened recently",
        "- **The floor**: every room, what it's for and who is based there",
        "- **AI and data science**: ask me anything, from neural networks to data analysis",
        "",
        "What would you like to start with?",
      ].join("\n"),
      docs: [],
    };

  // one named person, project, room or event ("who is Revathi?", "tell me about Buildathon 2")
  const entity = findEntity(q, { people, rooms, projects, items });
  if (entity && (ASKS_ABOUT.test(q) || q.split(" ").length <= 4)) {
    if (entity.kind === "person") return personAnswer(entity.v, roomName, doc(`person:${entity.v.id}`));
    if (entity.kind === "room") return roomAnswer(entity.v, people, doc(`room:${entity.v.id}`));
    if (entity.kind === "project") return projectAnswer(entity.v, doc(`project:${entity.v.id}`));
    return eventAnswer(entity.v, today, doc(`pulse:${entity.v.id}`));
  }
  if (entity) return null; // a harder question about something specific: the model takes it, with the records

  if (HEAD.test(q)) {
    const heads = people.filter((p) => /\bhead\b/i.test(p.designation ?? ""));
    if (!heads.length || !o.people) return null;
    return {
      text: `The AD team has ${heads.length === 1 ? "one Head" : `${heads.length} Heads`}: ${list(heads.map((h) => `**${h.name}**`))} [S1]. ${pick(["Would you like to meet the rest of the team?", "Shall I tell you about the rest of the team?"], q)}`,
      docs: [o.people],
    };
  }
  if (PEOPLE.test(q) && o.people) {
    const byRole = [...Map.groupBy(people, (p) => p.designation || "Other roles")].sort((a, b) => rank(a[0]) - rank(b[0]));
    return {
      text: [
        `The AD team has **${people.length} people** [S1]:`,
        ...byRole.map(([role, ps]) => `- **${plural(role, ps.length)}**: ${list(ps.map((p) => p.name))}`),
        "",
        "You can see where each of them sits in AD Space, with the People layer on.",
      ].join("\n"),
      docs: [o.people],
    };
  }
  if (PROJECTS.test(q) && o.projects) {
    const shown = projects.filter((p) => shortTitle(p.title).length <= 40).sort((a, b) => Number(b.featured) - Number(a.featured) || Number(!!b.video) - Number(!!a.video)).slice(0, 5);
    const films = projects.filter((p) => p.video).length;
    return {
      text: [
        `Students have built **${projects.length} projects** on the AD Innovation wall [S1]. A few of them:`,
        ...shown.map((p) => `- **${shortTitle(p.title)}**`),
        "",
        films === projects.length
          ? "Every one of them has a demo film you can watch on the AD Innovation wall. Want to hear about any of these?"
          : films
            ? `${films} of them have demo films you can watch on the AD Innovation wall. Want to hear about any of these?`
            : "Want to hear about any of these?",
      ].join("\n"),
      docs: [o.projects],
    };
  }
  if (EVENTS.test(q)) {
    const upcoming = items.filter((i) => i.date && (i.endDate ?? i.date) >= today).sort((a, b) => a.date!.localeCompare(b.date!));
    const recent = items.filter((i) => i.date && (i.endDate ?? i.date) < today).sort((a, b) => b.date!.localeCompare(a.date!));
    if (!items.length) return { text: "No department activities have been published on AD Pulse yet. Do check back soon!", docs: [] };
    const line = (i: PulseItem) => `- **${i.title}**${dates(i) ? `, ${dates(i)}` : ""}${i.venue ? `, ${i.venue}` : ""}`;
    return {
      text: [
        upcoming.length ? (upcoming.length === 1 ? "Here's what's coming up [S1]:" : `There are ${upcoming.length} events coming up [S1]:`) : "There are no upcoming events listed right now [S1].",
        ...upcoming.slice(0, 5).map(line),
        ...(recent.length ? ["", upcoming.length ? "Recently:" : "Most recently:", ...recent.slice(0, 3).map(line)] : []),
        "",
        "You'll find the details on AD Pulse. Want to know more about any of them?",
      ].join("\n"),
      docs: [o.events],
    };
  }
  if (ROOMS.test(q) && o.rooms)
    return {
      text: [
        `The AD floor has **${rooms.length} rooms** [S1]:`,
        ...rooms.map((r) => `- **${r.name}**${r.type ? `, ${lowerFirst(r.type)}` : ""}${r.capacity ? `, ${r.capacity} seats` : ""}`),
        "",
        "Open AD Space to explore them in 3D.",
      ].join("\n"),
      docs: [o.rooms],
    };
  return null;
}

type Entity =
  | { kind: "person"; v: Person }
  | { kind: "room"; v: RoomContent }
  | { kind: "project"; v: Project }
  | { kind: "event"; v: PulseItem };

/** The one person, room, project or event the question names; null when it names none, or more than one. */
function findEntity(
  q: string,
  c: { people: Person[]; rooms: RoomContent[]; projects: Project[]; items: PulseItem[] },
): Entity | null {
  const found: Entity[] = [];
  for (const v of c.items) if (has(q, v.title)) found.push({ kind: "event", v });
  for (const v of c.projects) if (has(q, v.title) || (shortTitle(v.title).length >= 5 && has(q, shortTitle(v.title)))) found.push({ kind: "project", v });
  for (const v of c.rooms) if (has(q, v.name)) found.push({ kind: "room", v });
  const first = (p: Person) => p.name.split(" ")[0];
  for (const v of c.people) {
    const unique = c.people.filter((p) => first(p).toLowerCase() === first(v).toLowerCase()).length === 1;
    if (has(q, v.name) || (first(v).length >= 4 && unique && has(q, first(v)))) found.push({ kind: "person", v });
  }
  return found.length === 1 ? found[0] : null;
}

function personAnswer(p: Person, roomName: Map<string, string>, d: KnowledgeDoc | null): Instant | null {
  if (!d) return null;
  const room = p.room ? roomName.get(p.room) : null;
  const first = p.name.split(" ")[0];
  const parts = [
    `**${p.name}** is ${p.designation ? `${article(p.designation)} ${p.designation}` : "a member"} in the AD team${room ? `, based in ${the(room)}` : ""} [S1].`,
  ];
  if (p.expertise.length) parts.push(`${first}'s areas include ${list(p.expertise.slice(0, 5))} [S1].`);
  const bio = lead(p.bio, 200);
  if (bio) parts.push(bio);
  parts.push(room ? `You can find ${first} on the map in AD Space.` : "");
  return { text: parts.filter(Boolean).join(" "), docs: [d] };
}

function roomAnswer(r: RoomContent, people: Person[], d: KnowledgeDoc | null): Instant | null {
  if (!d) return null;
  const here = people.filter((p) => p.room === r.id).map((p) => p.name);
  const purpose = r.purpose && !norm(r.type ?? "").includes(norm(r.purpose).replace(/s$/, "")) ? r.purpose : null; // "Meeting room: meetings" says it twice
  const lines = [
    `**${upperFirst(the(r.name))}** is ${r.type ? `${article(r.type)} ${lowerFirst(r.type)}` : "a room on the AD floor"}${purpose ? `: ${lowerFirst(purpose.replace(/\.$/, ""))}` : ""}${r.capacity ? `, with ${r.capacity} seats` : ""} [S1].`,
  ];
  if (here.length) lines.push(`Based here: ${list(here)} [S1].`);
  if (r.activities.length) {
    lines.push("", "What happens here:");
    for (const a of r.activities) lines.push(`- **${a.title}**${a.description ? `: ${lowerFirst(a.description.replace(/\.$/, ""))}` : ""}`);
  }
  lines.push("", "Open AD Space to see it on the floor.");
  return { text: lines.join("\n"), docs: [d] };
}

function projectAnswer(p: Project, d: KnowledgeDoc | null): Instant | null {
  if (!d) return null;
  const solution = plain(lead(p.solution) ?? lead(p.howItWorks) ?? lead(p.value));
  const lines = [
    `**${shortTitle(p.title)}** is a student project${p.contributors.length ? ` by ${list(p.contributors)}` : ""} [S1].`,
    solution ? `${solution} [S1]` : "",
    p.technologies.length ? `It's built with ${list(p.technologies.slice(0, 5))}.` : "",
    p.video ? "You can watch its demo film on the AD Innovation wall." : "You'll find it on the AD Innovation wall.",
  ];
  return { text: lines.filter(Boolean).join(" "), docs: [d] };
}

function eventAnswer(i: PulseItem, today: string, d: KnowledgeDoc | null): Instant | null {
  if (!d) return null;
  const when = dates(i);
  const upcoming = i.date ? (i.endDate ?? i.date) >= today : false;
  const lines = [
    `**${i.title}**${i.summary ? `: ${lowerFirst(i.summary.replace(/\.$/, ""))}` : ""} [S1].`,
    when || i.venue ? `${upcoming ? "It's coming up" : "It took place"}${when ? ` ${/ to /.test(when) ? "from" : "on"} ${when}` : ""}${i.venue ? ` at ${i.venue}` : ""} [S1].` : "",
    lead(i.details, 220) ?? "",
    i.participants.length ? `It's for ${list(i.participants.map(lowerFirst))} [S1].` : "",
    "There's more on AD Pulse.",
  ];
  return { text: lines.filter(Boolean).join(" "), docs: [d] };
}

/** Room names that read better with "the": "the Conference Room", "the Alcove"; not "the Cohort B". */
const the = (name: string) => (/\b(room|cabin|studio|alcove)$/i.test(name) ? `the ${name}` : name);
/** The sheet's ideation shorthand ("I02 was selected because it uses…") as plain speech ("It uses…"). */
const plain = (s: string | null) => (s ? s.replace(/^I\d+\b[^,]*?\bwas selected because (it )?/i, (_m, it) => (it ? "It " : "")).replace(/^./, (c) => c.toUpperCase()) : null);

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const plural = (role: string, n: number) => (n === 1 ? role : /\bHead$/.test(role) ? `${role}s` : role.replace(/\b(Engineer|Trainee)\b(?!.*\b(Engineer|Trainee)\b)/, "$1s"));
const RANKS = [/head/i, /senior/i, /engineer 2/i, /engineer 1/i, /engineer$/i, /trainee/i];
const rank = (role: string) => {
  const i = RANKS.findIndex((r) => r.test(role));
  return i < 0 ? RANKS.length : i;
};
