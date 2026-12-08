/**
 * Provider adapter (SPEC 5.2): the screen never depends on a particular model service.
 * - mock: deterministic answers composed only from the matched records, for the laptop and tests. Labelled on screen.
 * - ollama: the local open-weight model on the RTX 3090 workstation, over the LAN.
 * Hosted inference is not wired in: it needs authorisation to send department data (SPEC 5.2, 9.3).
 *
 * Configuration (apps/web/.env.local, never sent to the browser):
 *   INTELLIGENCE_PROVIDER = auto | ollama | mock   (auto by default; a named provider is the master's manual override)
 *   OLLAMA_URL            = http://<workstation>:11434
 *   OLLAMA_MODEL          = the model to use, e.g. llama3.1:8b
 */
import type { ChatMessage, ProviderId } from "../protocol";
import type { KnowledgeDoc } from "./retrieve";
import { buildMessages } from "./policy";

export interface Provider {
  id: ProviderId;
  healthy(): Promise<boolean>;
  /** Streams the answer as text pieces. */
  answer(history: ChatMessage[], docs: KnowledgeDoc[], signal: AbortSignal): AsyncIterable<string>;
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), resolve()), { once: true });
  });

/** The first sentence of a record's most descriptive line, for the mock's summaries. */
function gist(doc: KnowledgeDoc): string {
  const pick = (label: string) => doc.text.split("\n").find((l) => l.startsWith(`${label}: `))?.slice(label.length + 2);
  const line =
    pick("Summary") ?? pick("Solution") ?? pick("Purpose") ?? pick("Role") ?? pick("Abstract") ?? pick("Problem") ?? doc.detail ?? "";
  const sentence = /^(.{20,}?[.!?])(\s|$)/.exec(line)?.[1] ?? line;
  return sentence.length > 220 ? `${sentence.slice(0, 220).replace(/\s+\S*$/, "")}…` : sentence;
}

export function mockAnswer(docs: KnowledgeDoc[]): string {
  if (!docs.length)
    return "The AD NEXUS knowledge base does not currently contain that. In development mode I answer only from the kiosk's own records; general questions need the AI model on the department workstation.";
  const top = docs.slice(0, 3);
  return [
    "Here is what the AD NEXUS knowledge base holds on that:",
    ...top.map((d, i) => `- **${d.title}**${gist(d) ? `: ${gist(d)}` : ""} [S${i + 1}]`),
  ].join("\n");
}

export const mockProvider: Provider = {
  id: "mock",
  healthy: async () => true,
  async *answer(_history, docs, signal) {
    for (const word of mockAnswer(docs).split(/(?<=\s)/)) {
      if (signal.aborted) return;
      yield word;
      await sleep(18, signal);
    }
  },
};

export function ollamaProvider(url: string, model: string): Provider {
  const base = url.replace(/\/$/, "");
  return {
    id: "ollama",
    async healthy() {
      try {
        const r = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(2500) });
        if (!r.ok) return false;
        const { models } = (await r.json()) as { models?: { name: string }[] };
        return (models ?? []).some((m) => m.name === model || m.name === `${model}:latest`);
      } catch {
        return false;
      }
    },
    async *answer(history, docs, signal) {
      const res = await fetch(`${base}/api/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ model, messages: buildMessages(history, docs), stream: true, options: { temperature: 0.2 } }),
        signal,
      });
      if (!res.ok || !res.body) throw new Error(`the model service answered ${res.status}`);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        let nl;
        while ((nl = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (!line) continue;
          const msg = JSON.parse(line) as { message?: { content?: string }; done?: boolean; error?: string };
          if (msg.error) throw new Error(msg.error);
          if (msg.message?.content) yield msg.message.content;
          if (msg.done) return;
        }
      }
    },
  };
}

export interface Selection {
  provider: Provider | null;
  mode: "auto" | "manual";
}

/**
 * Picks the provider for this request. Auto mode uses the local model when it is healthy; there is no cloud fallback
 * until one is authorised, so an unhealthy local model means "unavailable", never a faked answer. A named provider is
 * the master's manual override and is used only if healthy.
 */
export async function selectProvider(env: Record<string, string | undefined> = process.env): Promise<Selection> {
  const choice = (env.INTELLIGENCE_PROVIDER ?? "auto").trim().toLowerCase();
  const ollama = env.OLLAMA_URL && env.OLLAMA_MODEL ? ollamaProvider(env.OLLAMA_URL, env.OLLAMA_MODEL) : null;
  if (choice === "mock") return { provider: mockProvider, mode: "manual" };
  if (choice === "ollama") return { provider: ollama && (await ollama.healthy()) ? ollama : null, mode: "manual" };
  return { provider: ollama && (await ollama.healthy()) ? ollama : null, mode: "auto" };
}
