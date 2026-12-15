"use client";

/**
 * Spoken answers (SPEC 5.4): the text an answer shows, read aloud by the voice service (Kokoro) sentence by sentence
 * while the answer is still arriving. Text is always on screen; sound is optional and muteable. If the voice service
 * is down, the kiosk stays silent rather than falling back to a flat system voice.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { GENERAL_LABEL } from "./labels";

/*
 * Chunk sizes keep speech continuous: synthesis runs at roughly 0.6x real time on the laptop, so while one chunk
 * plays, the next (no more than about twice as long) is ready before it ends. A short sentence alone followed by a
 * long one is what leaves a gap, so short sentences wait for the next, and long ones split at a clause.
 */
const MAX_CHUNK = 140;
const MIN_CHUNK = 50;
const VOLUME = 0.85;

/** Split text longer than MAX_CHUNK, preferring a clause break (, ; :) and otherwise a space. */
function pieces(text: string): string[] {
  const out: string[] = [];
  let rest = text;
  while (rest.length > MAX_CHUNK) {
    const head = rest.slice(0, MAX_CHUNK + 1);
    const clause = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "), head.lastIndexOf(": "));
    const space = head.lastIndexOf(" ");
    const cut = clause >= MIN_CHUNK ? clause + 1 : space > 0 ? space : MAX_CHUNK;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/** What to say for a piece of answer text: no citations, Markdown or labels. */
export function speakable(text: string): string {
  return text
    .replaceAll(GENERAL_LABEL, "")
    .replace(/\s*[[(]S\d+[\])]/g, "")
    .replace(/\*\*|`/g, "")
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The finished sentences in `text` after `from`, grouped into chunks ready to speak, and where the next search starts.
 * A sentence ends at . ! or ? followed by a space, or at a line break. Sentences are gathered until a chunk is at
 * least MIN_CHUNK long; a shorter group stays unspoken until more text arrives, or until `final`, when the rest is
 * said whatever its length.
 */
export function nextChunks(text: string, from: number, final: boolean): { chunks: string[]; next: number } {
  const rest = text.slice(from);
  const ends = [...rest.matchAll(/[.!?](?=\s)|\n/g)].map((m) => m.index + m[0].length);
  if (final) ends.push(rest.length);

  const chunks: string[] = [];
  let start = 0;
  let consumed = 0;
  let group = "";
  for (const end of ends) {
    const s = speakable(rest.slice(start, end));
    start = end;
    if (s) group = group ? `${group} ${s}` : s;
    if (group && (group.length >= MIN_CHUNK || (final && end === rest.length))) {
      chunks.push(...pieces(group));
      group = "";
    }
    if (!group) consumed = end;
  }
  return { chunks, next: from + consumed };
}

/**
 * Plays spoken chunks in order. `stop()` silences it at once and drops everything queued; muting also stops it.
 * While `available` is false (the voice service is down) nothing is requested at all.
 */
export function useSpeaker(available: boolean) {
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const generation = useRef(0);
  const queue = useRef<string[]>([]); // chunks waiting to be synthesised
  const ahead = useRef<Promise<Blob | null> | null>(null); // the next chunk's audio, being synthesised
  const playing = useRef(false);
  const current = useRef<{ audio: HTMLAudioElement; finish: () => void } | null>(null);
  const position = useRef(0);
  const mutedRef = useRef(false);
  const availableRef = useRef(available);
  useEffect(() => {
    availableRef.current = available;
  }, [available]);

  const stop = useCallback(() => {
    generation.current++;
    queue.current = [];
    ahead.current = null;
    playing.current = false;
    position.current = 0;
    current.current?.audio.pause();
    current.current?.finish();
    current.current = null;
    setSpeaking(false);
  }, []);

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
    if (mutedRef.current) stop();
  }, [stop]);
  useEffect(() => stop, [stop]); // leaving the page silences it

  /*
   * Audio is asked for one chunk ahead of what is playing, never all at once: the voice service works through
   * requests one at a time, and a long answer's last sentences would otherwise time out waiting in its queue.
   */
  const fill = useCallback(() => {
    if (ahead.current || !queue.current.length) return;
    const text = queue.current.shift()!;
    ahead.current = fetch("/api/intelligence/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) })
      .then((r) => (r.ok ? r.blob() : null))
      .catch(() => null);
  }, []);

  const pump = useCallback(async (gen: number) => {
    if (playing.current) return;
    playing.current = true;
    setSpeaking(true);
    for (fill(); ahead.current && generation.current === gen; fill()) {
      const pending = ahead.current;
      ahead.current = null;
      const blob = await pending;
      if (generation.current !== gen) return;
      fill(); // synthesise the next chunk while this one plays
      if (!blob) continue;
      const url = URL.createObjectURL(blob);
      await new Promise<void>((finish) => {
        const audio = new Audio(url);
        audio.volume = VOLUME;
        current.current = { audio, finish };
        audio.onended = audio.onerror = () => finish();
        audio.play().catch(() => finish());
      });
      URL.revokeObjectURL(url);
    }
    if (generation.current === gen) {
      playing.current = false;
      current.current = null;
      setSpeaking(false);
    }
  }, [fill]);

  const enqueue = useCallback(
    (chunks: string[]) => {
      if (mutedRef.current || !availableRef.current || !chunks.length) return;
      queue.current.push(...chunks);
      if (playing.current) fill(); // arriving while a chunk plays: get the next one ready
      void pump(generation.current);
    },
    [pump, fill],
  );

  /** Say a whole text now, after anything already queued. */
  const say = useCallback((text: string) => enqueue(nextChunks(text, 0, true).chunks), [enqueue]);

  /** Start reading a new answer as it streams in: call `feed` with the text so far, then `flush` when it is done. */
  const begin = useCallback(() => {
    position.current = 0;
  }, []);
  const feed = useCallback(
    (text: string, final = false) => {
      const { chunks, next } = nextChunks(text, position.current, final);
      position.current = next;
      enqueue(chunks);
    },
    [enqueue],
  );

  return { speaking, muted, toggleMute, say, begin, feed, stop };
}
