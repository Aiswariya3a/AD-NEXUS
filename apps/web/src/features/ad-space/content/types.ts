/** AD Space layer content (SPEC 8.4), built by scripts/build-space-content.mjs into public/content/space.json. */
export type LayerId = "space" | "people" | "activities";

export interface RoomActivity {
  title: string;
  description: string | null;
  when: string | null;
}

export interface RoomContent {
  id: string; // a space id from the geometry
  name: string;
  type: string | null;
  purpose: string | null;
  capacity: number | null;
  usedBy: string | null;
  activities: RoomActivity[];
}

export interface Person {
  id: string;
  name: string;
  team: string | null;
  designation: string | null;
  room: string | null;
  photo: string | null;
  expertise: string[];
  bio: string | null;
  github: { login: string; publicRepos: number; fetchedAt: string } | null;
  expertiseSource: "github" | "typed";
}

export interface SpaceContent {
  version: 1;
  builtAt: string;
  rooms: RoomContent[];
  people: Person[];
}

export const EMPTY_CONTENT: SpaceContent = { version: 1, builtAt: "", rooms: [], people: [] };
