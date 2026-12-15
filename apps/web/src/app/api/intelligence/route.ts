import { connection } from "next/server";
import { LIMITS, type ChatEvent, type ChatMessage, type ProviderId } from "@/features/intelligence/protocol";
import { instantAnswer } from "@/features/intelligence/server/instant";
import { loadKnowledge, overviewsFor, overviewsFrom } from "@/features/intelligence/server/knowledge";
import { asSources, isGeneralQuestion, relevantTo, retrievalQueries } from "@/features/intelligence/server/policy";
import { selectProvider } from "@/features/intelligence/server/providers";
import { search, type KnowledgeDoc } from "@/features/intelligence/server/retrieve";

/**
 * AD Intelligence answers (SPEC 5): retrieves the matching AD NEXUS records, then streams the provider's answer as
 * newline-delimited JSON events. Nothing the visitor types is logged or stored (SPEC 5.8).
 */
export async function POST(request: Request) {
  await connection();
  const history = parse(await request.json().catch(() => null));
  if (!history) return events([{ type: "error", code: "invalid", message: "That message could not be read." }], 400);

  const knowledge = await loadKnowledge();
  const today = new Date().toISOString().slice(0, 10);
  const question = history[history.length - 1].content;

  // the questions visitors ask most are answered straight from the records, even if the model is down
  const ready = retrievalQueries(history).length === 1 ? instantAnswer(question, knowledge, today) : null;
  if (ready) return answer("kiosk", ready.docs, false, typed(ready.text, request.signal), request.signal);

  const { provider } = await selectProvider();
  if (!provider)
    return events([{ type: "error", code: "unavailable", message: "AD Intelligence is temporarily unavailable." }], 503);

  let found: KnowledgeDoc[] = [];
  for (const q of retrievalQueries(history)) {
    found = search(knowledge.index, q).map((r) => r.doc);
    if (found.length) break;
  }
  found = relevantTo(question, found);
  // a broad question ("who works here?") gets the matching overview first, then at most two individual records
  const overviews = overviewsFor(question, overviewsFrom(knowledge.space, knowledge.innovation, knowledge.pulse, today));
  const docs = overviews.length ? [...overviews, ...found.slice(0, 2)] : found;
  const general = !docs.length && isGeneralQuestion(question);
  return answer(provider.id, docs, general, provider.answer(history, docs, request.signal), request.signal);
}

/** Streams an answer as newline-delimited JSON events: its sources first, then the text as it arrives. */
function answer(provider: ProviderId, docs: KnowledgeDoc[], general: boolean, text: AsyncIterable<string>, signal: AbortSignal) {
  const encoder = new TextEncoder();
  const line = (e: ChatEvent) => encoder.encode(`${JSON.stringify(e)}\n`);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(line({ type: "meta", provider, sources: asSources(docs), general }));
      try {
        for await (const t of text) controller.enqueue(line({ type: "delta", text: t }));
        controller.enqueue(line({ type: "done" }));
      } catch {
        if (!signal.aborted) controller.enqueue(line({ type: "error", code: "failed", message: "The answer was interrupted. Please ask again." }));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}

/** A prepared answer, delivered a few words at a time like every other answer. */
async function* typed(text: string, signal: AbortSignal): AsyncIterable<string> {
  const words = text.match(/\S+\s*/g) ?? [];
  for (let i = 0; i < words.length; i += 3) {
    if (signal.aborted) return;
    yield words.slice(i, i + 3).join("");
    await new Promise((r) => setTimeout(r, 35));
  }
}

/** The recent conversation, validated: alternating roles are not required, but sizes are capped. */
function parse(body: unknown): ChatMessage[] | null {
  const list = (body as { messages?: unknown })?.messages;
  if (!Array.isArray(list) || list.length === 0) return null;
  const messages = list.slice(-LIMITS.history).map((m) => ({
    role: (m as ChatMessage)?.role,
    content: typeof (m as ChatMessage)?.content === "string" ? (m as ChatMessage).content.trim() : "",
  }));
  if (messages.some((m) => (m.role !== "user" && m.role !== "assistant") || !m.content)) return null;
  const last = messages[messages.length - 1];
  if (last.role !== "user" || last.content.length > LIMITS.messageChars) return null;
  return messages.map((m) => ({ ...m, content: m.content.slice(0, 4000) }));
}

function events(list: ChatEvent[], status: number) {
  return new Response(list.map((e) => JSON.stringify(e)).join("\n") + "\n", {
    status,
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
