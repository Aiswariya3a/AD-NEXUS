"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/browser";
import BackHome from "../shell/BackHome";
import { useExperience, useIdleHold } from "../shell/ExperienceShell";
import HudCore from "../standby/HudCore";
import { parseBlocks, type Span } from "./markdown";
import { useSpeaker } from "./speech";
import { LIMITS, type ChatEvent, type ChatMessage, type ProviderId, type Source, type SourceKind, type Status } from "./protocol";
import styles from "./Intelligence.module.css";

/** Provisional wording (SPEC 5.4: the exact greeting is still to be finalised). */
const GREETING = "Good day. I'm AD Intelligence. Ask me about the lab's projects, people and spaces, or anything in AI and data science.";
const FOLLOW_UPS = ["Tell me more", "Explain it more simply"];
const STATUS_EVERY_MS = 30_000;

interface Turn {
  id: number;
  role: "user" | "assistant";
  content: string;
  state: "streaming" | "done" | "error";
  sources?: Source[];
  provider?: ProviderId;
  general?: boolean;
  error?: string;
}

type Phase = "ready" | "thinking" | "answering" | "speaking" | "unavailable";

/**
 * AD Intelligence (SPEC 5, DESIGN.md §10): a conversation with the department's guide. Answers come from the
 * server's provider (the local model, or the labelled development mock), grounded in the kiosk's own records, with
 * a small "Sources" label under each answer. Text only; the short greeting can also be spoken, and audio can be
 * muted. Nothing is stored: New conversation, going home or standby clears it all.
 */
export default function IntelligenceView() {
  const reducedMotion = useReducedMotion();
  const [status, setStatus] = useState<Status | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const nextId = useRef(1);
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const voice = Boolean(status?.voice && status.available);
  const { speaking, muted, toggleMute, say, begin, feed, stop: silence } = useSpeaker(voice);
  const greeted = useRef(false);

  const streaming = turns.some((t) => t.state === "streaming");
  useIdleHold(streaming || speaking); // the kiosk never leaves mid-answer (SPEC 4.4)
  const { showing } = useExperience();

  // ---- availability and today's suggestions
  useEffect(() => {
    let cancelled = false;
    const check = () =>
      fetch("/api/intelligence/status", { cache: "no-store" })
        .then((r) => r.json() as Promise<Status>)
        .then((s) => {
          if (!cancelled) setStatus(s);
        })
        .catch(
          () =>
            !cancelled &&
            setStatus((s) => (s ? { ...s, available: false } : { available: false, provider: null, mode: "auto", voice: false, suggestions: [] })),
        );
    check();
    const id = window.setInterval(check, STATUS_EVERY_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  // the short spoken greeting, once per visit, decided on the first status (SPEC 5.4); the text is always on screen.
  // An effect, so the speaker already knows the voice is available; say() is silent when muted.
  useEffect(() => {
    if (!status || greeted.current || showing) return; // during the show it waits for the visitor's first touch
    greeted.current = true;
    if (voice) say(GREETING);
  }, [status, voice, say, showing]);

  // Next.js keeps this route's state when the visitor leaves (cacheComponents); start fresh on the next visit
  useLayoutEffect(
    () => () => {
      abort.current?.abort();
      silence();
      greeted.current = false; // greet again on the next visit
      setTurns([]);
      setDraft("");
    },
    [silence],
  );

  // keep the newest text in view
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reducedMotion ? "auto" : "smooth" });
  }, [turns, reducedMotion]);

  const patch = (id: number, fn: (t: Turn) => Turn) => setTurns((all) => all.map((t) => (t.id === id ? fn(t) : t)));

  const ask = useCallback(
    async (question: string) => {
      const q = question.trim().slice(0, LIMITS.messageChars);
      if (!q || streaming) return;
      const history: ChatMessage[] = [
        ...turns.filter((t) => t.state === "done" && t.content).map((t): ChatMessage => ({ role: t.role, content: t.content })),
        { role: "user" as const, content: q },
      ].slice(-LIMITS.history);
      const userId = nextId.current++;
      const id = nextId.current++;
      setTurns((all) => [...all, { id: userId, role: "user", content: q, state: "done" }, { id, role: "assistant", content: "", state: "streaming" }]);
      setDraft("");
      silence(); // a new question interrupts the previous answer
      begin();
      let spoken = "";

      const ctrl = new AbortController();
      abort.current = ctrl;
      try {
        const res = await fetch("/api/intelligence", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ messages: history }),
          signal: ctrl.signal,
        });
        if (!res.body) throw new Error("no answer");
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = "";
        let finished = false;
        while (!finished) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += value;
          let nl;
          while ((nl = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line) continue;
            const e = JSON.parse(line) as ChatEvent;
            if (e.type === "meta") patch(id, (t) => ({ ...t, sources: e.sources, provider: e.provider, general: e.general }));
            else if (e.type === "delta") {
              patch(id, (t) => ({ ...t, content: t.content + e.text }));
              spoken += e.text;
              feed(spoken);
            } else if (e.type === "done") {
              feed(spoken, true);
              patch(id, (t) => ({ ...t, state: "done" }));
              finished = true;
            } else if (e.type === "error") {
              if (e.code === "unavailable") setStatus((s) => (s ? { ...s, available: false } : s));
              patch(id, (t) => ({ ...t, state: "error", error: e.message }));
              finished = true;
            }
          }
        }
        if (!finished) patch(id, (t) => ({ ...t, state: "error", error: "The answer was interrupted. Please ask again." }));
      } catch {
        if (ctrl.signal.aborted) return;
        patch(id, (t) => ({ ...t, state: "error", error: "AD Intelligence could not be reached. Please check the connection and ask again." }));
      }
    },
    [streaming, turns, silence, begin, feed],
  );

  const newConversation = () => {
    abort.current?.abort();
    silence();
    setTurns([]);
    setDraft("");
    input.current?.focus();
  };

  const available = status?.available ?? true; // assume available until the first check says otherwise
  const last = turns[turns.length - 1];
  const phase: Phase = !available
    ? "unavailable"
    : last?.state === "streaming"
      ? last.content
        ? "answering"
        : "thinking"
      : speaking
        ? "speaking"
        : "ready";
  const mock = turns.some((t) => t.provider === "mock") || status?.provider === "mock";

  return (
    <main className={styles.root}>
      <div className={styles.backdrop} aria-hidden="true" />

      <header className={styles.header}>
        <BackHome />
        <div className={styles.heading}>
          <h1 className={styles.title}>AD Intelligence</h1>
          <p className={styles.subtitle}>Ask about the lab, or anything in AI and data science</p>
        </div>
        <div className={styles.controls}>
          {voice && ( // no sound control when there is no voice to control
            <button type="button" className={styles.control} onClick={toggleMute} aria-pressed={muted}>
              <SoundIcon off={muted} />
              <span>{muted ? "Sound off" : "Sound on"}</span>
            </button>
          )}
          <button type="button" className={styles.control} onClick={newConversation} disabled={!turns.length}>
            <NewIcon />
            <span>New conversation</span>
          </button>
        </div>
      </header>

      <aside className={`${styles.presence} ${styles[phase]}`} aria-live="polite">
        <div className={styles.coreWrap}>
          <HudCore className={styles.core} />
        </div>
        <p className={styles.phase}>
          <span className={styles.phaseDot} aria-hidden="true" />
          {phase === "ready" && "Ready"}
          {phase === "thinking" && "Thinking…"}
          {phase === "answering" && "Answering…"}
          {phase === "speaking" && "Speaking…"}
          {phase === "unavailable" && "Temporarily unavailable"}
        </p>
        {mock && (
          <p className={styles.devNote} role="note">
            <strong>Development mode</strong>
            <span>Answers are put together from the kiosk&apos;s own records. No AI model is connected.</span>
          </p>
        )}
      </aside>

      <section className={styles.chat} aria-label="Conversation">
        <div ref={scroller} className={styles.scroller}>
          <div className={styles.thread}>
            <div className={`${styles.turn} ${styles.assistant}`}>
              <p className={styles.greeting}>{GREETING}</p>
            </div>

            {turns.map((t) =>
              t.role === "user" ? (
                <div key={t.id} className={`${styles.turn} ${styles.user}`}>
                  <p className={styles.bubble}>{t.content}</p>
                </div>
              ) : (
                <Answer key={t.id} turn={t} onRetry={() => retry(t)} />
              ),
            )}

            {!available && (
              <p className={styles.unavailable} role="status">
                AD Intelligence is temporarily unavailable. The rest of AD NEXUS still works; please try again in a little while.
              </p>
            )}
          </div>
        </div>

        <div className={styles.dock}>
          {available && !streaming && (
            <div className={styles.chips}>
              {(turns.length === 0 ? (status?.suggestions ?? []) : last?.state === "done" ? FOLLOW_UPS : []).map((s) => (
                <button key={s} type="button" className={styles.chip} onClick={() => ask(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <form
            className={styles.inputBar}
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft);
            }}
          >
            <input
              ref={input}
              className={styles.input}
              type="text"
              value={draft}
              maxLength={LIMITS.messageChars}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={available ? "Type a question…" : "AD Intelligence is temporarily unavailable"}
              aria-label="Your question"
              enterKeyHint="send"
              autoComplete="off"
            />
            <button type="submit" className={styles.send} disabled={!available || streaming || !draft.trim()} aria-label="Send">
              <SendIcon />
            </button>
          </form>
        </div>
      </section>
    </main>
  );

  function retry(t: Turn) {
    const i = turns.indexOf(t);
    const question = turns[i - 1]?.role === "user" ? turns[i - 1].content : null;
    if (!question) return;
    setTurns((all) => all.filter((x, k) => k !== i && k !== i - 1));
    // ask after the failed pair is gone, so it is not sent as context
    window.setTimeout(() => ask(question), 0);
  }
}

// ---------------------------------------------------------------- an answer

const KIND: Record<SourceKind, string> = {
  overview: "Overview",
  room: "Space",
  person: "People",
  project: "Project",
  publication: "Publication",
  pulse: "Pulse",
};

function Answer({ turn: t, onRetry }: { turn: Turn; onRetry: () => void }) {
  const [open, setOpen] = useState(false);
  const blocks = parseBlocks(t.content);
  const sources = usedSources(t.content, t.sources ?? []);
  // marked by the server when the model didn't label it itself: the whole answer is general knowledge
  const wholeGeneral = Boolean(t.general && t.content && !blocks.some((b) => b.general));

  return (
    <div className={`${styles.turn} ${styles.assistant}`}>
      {t.state === "streaming" && !t.content && (
        <p className={styles.thinking} aria-label="Thinking">
          <span />
          <span />
          <span />
        </p>
      )}
      <div className={`${styles.answer} ${wholeGeneral ? styles.general : ""}`}>
        {wholeGeneral && <span className={styles.generalTag}>General knowledge</span>}
        {blocks.map((b, i) =>
          b.t === "p" ? (
            <p key={i} className={b.general ? styles.general : undefined}>
              {b.general && <span className={styles.generalTag}>General knowledge</span>}
              <Spans spans={b.spans} />
            </p>
          ) : (
            <ul key={i} className={b.general ? styles.general : undefined}>
              {b.items.map((item, k) => (
                <li key={k}>
                  <Spans spans={item} />
                </li>
              ))}
            </ul>
          ),
        )}
        {t.state === "streaming" && t.content && <span className={styles.caret} aria-hidden="true" />}
      </div>

      {t.state === "error" && (
        <p className={styles.error} role="alert">
          {t.error}
          <button type="button" className={styles.retry} onClick={onRetry}>
            Ask again
          </button>
        </p>
      )}

      {t.state === "done" && sources.length > 0 && (
        <div className={styles.sources}>
          <button type="button" className={styles.sourcesToggle} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            Sources · {sources.length}
            <Chevron open={open} />
          </button>
          {open && (
            <ul className={styles.sourceList}>
              {sources.map((s) => (
                <li key={s.id} className={styles.sourceCard}>
                  <span className={styles.sourceN}>{s.n}</span>
                  <span className={styles.sourceText}>
                    <span className={styles.sourceKind}>{KIND[s.kind]}</span>
                    <span className={styles.sourceTitle}>{s.title}</span>
                    {s.detail && <span className={styles.sourceDetail}>{s.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The records an answer actually used: the ones it cites with [S#], or, when the model forgot to cite, the ones it
 * names. Records that were retrieved but not used are not shown, so an answer never claims an unrelated source.
 */
function usedSources(text: string, sources: Source[]): Source[] {
  const cited = new Set([...text.matchAll(/[[(]S(\d+)[\])]/g)].map((m) => Number(m[1])));
  if (cited.size) return sources.filter((s) => cited.has(s.n));
  const lower = text.toLowerCase();
  return sources.filter((s) => s.title.length >= 4 && lower.includes(s.title.toLowerCase()));
}

function Spans({ spans }: { spans: Span[] }) {
  return spans.map((s, i) =>
    s.t === "text" ? (
      <span key={i}>{s.v}</span>
    ) : s.t === "bold" ? (
      <strong key={i}>{s.v}</strong>
    ) : s.t === "code" ? (
      <code key={i}>{s.v}</code>
    ) : (
      <sup key={i} className={styles.cite}>
        {s.n}
      </sup>
    ),
  );
}

// ---------------------------------------------------------------- icons

function SoundIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9v6h4l5 4V5L8 9z" />
      {off ? <path d="m17 9 4 6m0-6-4 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
    </svg>
  );
}

function NewIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h13M13 6l6 6-6 6" />
    </svg>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" style={{ transform: open ? "rotate(180deg)" : undefined }}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
