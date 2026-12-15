/** The AD Intelligence wire protocol, shared by the server routes and the screen. */

export type Role = "user" | "assistant";

export interface ChatMessage {
  role: Role;
  content: string;
}

export type ProviderId = "mock" | "ollama" | "kiosk"; // kiosk: answered from the records directly

export type SourceKind = "overview" | "room" | "person" | "project" | "publication" | "pulse";

/** A knowledge record an answer drew on, shown under the answer as "Sources". */
export interface Source {
  n: number; // the [S1] number the answer cites
  id: string;
  kind: SourceKind;
  title: string;
  detail: string | null;
}

/** One line of the streamed answer (newline-delimited JSON). */
export type ChatEvent =
  /** `general`: no department records matched a general AI or technology question, so the whole answer is general knowledge. */
  | { type: "meta"; provider: ProviderId; sources: Source[]; general: boolean }
  | { type: "delta"; text: string }
  | { type: "done" }
  | { type: "error"; code: "unavailable" | "failed" | "invalid"; message: string };

export interface Status {
  available: boolean;
  provider: ProviderId | null;
  /** "manual" when the master pinned a provider; "auto" when the server picks the healthy one */
  mode: "auto" | "manual";
  /** whether answers can be spoken (the voice service is reachable) */
  voice: boolean;
  suggestions: string[];
}

export const LIMITS = {
  messageChars: 1200, // a visitor's question
  history: 10, // messages sent back as context
} as const;
