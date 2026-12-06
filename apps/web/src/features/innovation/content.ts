/** AD Innovation content (SPEC 7), built by scripts/build-innovation-content.mjs into public/content/innovation.json. */
export interface Project {
  id: string;
  teamId: string;
  title: string;
  featured: boolean;
  order: number | null;
  domain: string | null;
  endUser: string | null;
  problem: string | null;
  solution: string | null;
  howItWorks: string | null;
  value: string | null;
  technologies: string[];
  outcomes: string | null;
  contributors: string[];
  github: string | null;
  demo: string | null;
  /** A still from the demo video, a short silent loop of it, and the full demo; null until a video is supplied. */
  image: string | null;
  loop: string | null;
  video: string | null;
}

export interface Publication {
  id: string;
  title: string;
  teamId: string | null;
  venue: string;
  year: string | null;
  abstract: string | null;
  methodology: string | null;
  findings: string | null;
  link: string | null;
  authors: string[];
}

export interface InnovationContent {
  version: 1;
  builtAt: string;
  projects: Project[];
  publications: Publication[];
}

export const EMPTY_INNOVATION: InnovationContent = { version: 1, builtAt: "", projects: [], publications: [] };

let cached: Promise<InnovationContent> | null = null;

/** Loads the wall content once; missing or malformed content shows an honest empty wall, never invented projects. */
export function loadInnovation(): Promise<InnovationContent> {
  cached ??= fetch("/content/innovation.json")
    .then((r) => (r.ok ? r.json() : EMPTY_INNOVATION))
    .then((d: InnovationContent) =>
      d && d.version === 1 && Array.isArray(d.projects) && Array.isArray(d.publications) ? d : EMPTY_INNOVATION,
    )
    .catch(() => EMPTY_INNOVATION);
  return cached;
}

/** First sentence (or the first ~180 characters) for cards and previews. */
export function lead(text: string | null, max = 180): string | null {
  if (!text) return null;
  const sentence = /^(.{40,}?[.!?])\s/.exec(text)?.[1] ?? text;
  return sentence.length > max ? `${sentence.slice(0, max).replace(/\s+\S*$/, "")}…` : sentence;
}

/** A web address shown as text: links are not followed on the kiosk, so visitors note them instead. */
export const displayUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
