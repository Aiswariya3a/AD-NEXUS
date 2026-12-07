/**
 * The answer policy (SPEC 5.3-5.5): department-first, never inventing institutional facts, general knowledge
 * clearly labelled, short for simple questions. The same policy is used for every provider.
 */
import { GENERAL_LABEL } from "../labels";
import type { ChatMessage, Source } from "../protocol";
import { tokenize, type KnowledgeDoc } from "./retrieve";

export { GENERAL_LABEL };

export const SYSTEM_PROMPT = `You are AD Intelligence, the guide on the AD NEXUS kiosk of the AI & Data Science department (AD) at the KGiSL School of Innovation. Visitors are students, parents, guests and staff, reading on a large touchscreen.

Manner: composed, intelligent, concise, professional, with an occasional touch of dry wit. Never theatrical. Do not introduce yourself again unless asked.

Rules:
1. Department facts come only from the AD NEXUS records given below each question, cited as [S1], [S2] after the sentence they support.
2. Never invent department facts: names, numbers, dates, rooms, achievements or projects that are not in the records.
3. If the records do not answer a question about the department, say plainly that the AD NEXUS knowledge base does not currently contain it.
4. For general questions (AI, data science, programming, technology), answer from your own knowledge in a separate paragraph that starts with "${GENERAL_LABEL}". Never cite records for it.
5. Keep simple answers to two or three sentences. For complex questions use a short structure: a one-line answer, then a few bullet points.
6. Plain text with simple Markdown only: **bold**, bullet lists starting with "- ". No headings, tables, images or links.
7. Do not ask visitors for names, phone numbers or e-mail addresses.`;

/** The retrieved records as numbered sources for the model and for the screen. */
export function asSources(docs: KnowledgeDoc[]): Source[] {
  return docs.map((d, i) => ({ n: i + 1, id: d.id, kind: d.kind, title: d.title, detail: d.detail }));
}

/** The visitor's question, followed by the records that may answer it. */
export function groundedQuestion(question: string, docs: KnowledgeDoc[]): string {
  const records = docs.length
    ? docs.map((d, i) => `[S${i + 1}]\n${d.text}`).join("\n\n")
    : "(no AD NEXUS records matched this question)";
  return `${question}\n\n--- AD NEXUS records ---\n${records}\n--- end of records ---`;
}

/** The messages for the model: the policy, the recent conversation, and the grounded latest question. */
export function buildMessages(history: ChatMessage[], docs: KnowledgeDoc[]): { role: "system" | "user" | "assistant"; content: string }[] {
  const last = history[history.length - 1];
  return [
    { role: "system", content: SYSTEM_PROMPT },
    ...history.slice(0, -1),
    { role: "user", content: groundedQuestion(last.content, docs) },
  ];
}

const REFERS_BACK = /\b(it|its|this|that|these|those|they|them|their|he|him|his|she|her|more|elaborate|simpl\w*|explain|why|how so)\b/i;

/**
 * What to search for, in order: the latest question alone, then, for a short follow-up that refers back ("tell me
 * more", "who built it?"), the latest question together with the one before it. A new short question ("what is the
 * capital of France?") is never mixed with the previous topic.
 */
export function retrievalQueries(history: ChatMessage[]): string[] {
  const asked = history.filter((m) => m.role === "user").map((m) => m.content);
  const last = asked[asked.length - 1] ?? "";
  const followUp = last.trim().split(/\s+/).length <= 6 && (REFERS_BACK.test(last) || tokenize(last).length === 0);
  return followUp && asked.length > 1 ? [last, `${asked[asked.length - 2]} ${last}`] : [last];
}
