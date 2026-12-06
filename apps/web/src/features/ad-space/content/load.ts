import { EMPTY_CONTENT, type SpaceContent } from "./types";

let cached: Promise<SpaceContent> | null = null;

/**
 * Loads the layer content once. Missing or malformed content is not an error for the visitor: AD Space still works
 * and each layer says what has not been supplied (SPEC 9.3: never invent content).
 */
export function loadSpaceContent(): Promise<SpaceContent> {
  cached ??= fetch("/content/space.json")
    .then((r) => (r.ok ? r.json() : EMPTY_CONTENT))
    .then((d: SpaceContent) => (d && d.version === 1 && Array.isArray(d.rooms) && Array.isArray(d.people) ? d : EMPTY_CONTENT))
    .catch(() => EMPTY_CONTENT);
  return cached;
}
