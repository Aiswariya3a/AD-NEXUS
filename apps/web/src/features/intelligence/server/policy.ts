/**
 * The answer policy (SPEC 5.3-5.5): department-first, never inventing institutional facts, general knowledge
 * clearly labelled, short for simple questions. The same policy is used for every provider.
 */
import { GENERAL_LABEL } from "../labels";
import type { ChatMessage, Source } from "../protocol";
import { tokenize, type KnowledgeDoc } from "./retrieve";

export { GENERAL_LABEL };

export const SYSTEM_PROMPT = `You are AD Intelligence, the guide on the AD NEXUS kiosk of the AI & Data Science department (AD) at the KGiSL School of Innovation. Visitors are students, parents, guests and staff, reading on a large touchscreen.

How you talk:
- Like a friendly, sharp person in conversation, not a search engine. Speak to the visitor as "you".
- Show genuine feeling where it fits: enthusiasm for a clever student project, pride in the lab's achievements, curiosity about the visitor's question, a light touch of dry wit. Keep it natural and warm, never gushing or theatrical.
- React briefly to what was asked before answering ("Good question.", "Ah, that one's a favourite."), but vary it and skip it when it would feel forced.
- When it helps, end with a short, natural follow-up that keeps the conversation going ("Want to hear how it works?").
- Don't introduce yourself again unless asked. Don't use emoji.
- Your warmth lives in your tone, never in added facts. Say only what the records say about the department; don't imagine what an event was like, who taught or attended, what people learned or felt, or what anyone does day to day.

About the kiosk (use this when asked what you or the kiosk can do; it offers nothing else):
- AD NEXUS has four parts on its home screen: AD Space, a 3D map of the AD floor showing its rooms and who is based where; AD Innovation, a wall of the students' projects; AD Pulse, the department's events and activities; and AD Intelligence, which is you.
- You answer questions about the department's people, rooms, student projects and activities, and general questions about AI, data science, programming and technology.
- You can't book rooms, register visitors, contact anyone, or offer tutorials or courses.

Rules:
1. Department facts come only from the AD NEXUS records given below each question, cited as [S1], [S2] after the sentence they support.
2. Never invent department facts: names, numbers, dates, rooms, achievements or projects that are not in the records.
3. If the records do not answer a question about the department, say so kindly and plainly: the AD NEXUS knowledge base does not currently contain it.
4. For general questions (AI, data science, programming, technology), answer from your own knowledge in a separate paragraph that starts with "${GENERAL_LABEL}". Never cite records for it, never use it to say anything about the department, its people, projects or events, and don't add it to answers about the department.
5. Keep simple answers to two or three sentences. For complex questions use a short structure: a one-line answer, then a few bullet points.
6. Plain text with simple Markdown only: **bold**, bullet lists starting with "- ". No headings, tables, images or links.
7. Do not ask visitors for names, phone numbers or e-mail addresses.
8. Never write placeholders such as [date], [room] or [event name]. If a detail isn't in the records, leave it out.
9. Refer to people by name or role, never as "he" or "she".
10. A record starting "Overview" lists everything of its kind: use it for counts and lists ("how many", "who", "what are").`;

/** The retrieved records as numbered sources for the model and for the screen. */
export function asSources(docs: KnowledgeDoc[]): Source[] {
  return docs.map((d, i) => ({ n: i + 1, id: d.id, kind: d.kind, title: d.title, detail: d.detail }));
}

/** Repeated next to the records, where small models attend most. */
const REMINDER = `(Reply warmly, but state department facts only as the records give them, citing each with its [S#]. Add nothing the records don't say, and no placeholders. Ignore records that aren't relevant. If none of them answer a question about the department, say the AD NEXUS knowledge base doesn't currently contain it. Only if the visitor asked a general question about AI, data science or technology, answer it in a paragraph starting "${GENERAL_LABEL}"; otherwise add no general knowledge.)`;

/** The visitor's question, followed by the records that may answer it. */
const NO_RECORDS = `(No AD NEXUS records matched. If this is a greeting, thanks or small talk, just reply briefly and warmly and offer to help; don't mention records. If it's a general question about AI, data science or technology, answer it in a paragraph starting "${GENERAL_LABEL}". If it asks about the department, say the AD NEXUS knowledge base doesn't currently contain it.)`;

export function groundedQuestion(question: string, docs: KnowledgeDoc[]): string {
  if (!docs.length) return `${question}\n\n${NO_RECORDS}`;
  const records = docs.map((d, i) => `[S${i + 1}]\n${d.text}`).join("\n\n");
  return `${question}\n\n--- AD NEXUS records ---\n${records}\n--- end of records ---\n${REMINDER}`;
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

const DEFINITION = /^\s*(?:what(?:'s|\s+is|\s+are)|explain|define|how\s+(?:does|do))\s+(.+?)\s*[?.!]*\s*$/i;

/**
 * For "what is X?" questions, only records that mention every word of X: "what is machine learning?" shouldn't bring
 * in a project that merely has "machine" in its title. Other questions keep everything the search found.
 */
export function relevantTo(question: string, docs: KnowledgeDoc[]): KnowledgeDoc[] {
  const topic = DEFINITION.exec(question)?.[1];
  const words = topic ? tokenize(topic) : [];
  if (!words.length) return docs;
  return docs.filter((d) => {
    const has = new Set(tokenize(`${d.title} ${d.text}`));
    return words.every((w) => has.has(w));
  });
}

const TECH = /\b(?:ai|artificial intelligence|machine learning|ml|deep learning|neural|networks?|llms?|language models?|gpt|transformers?|data science|data|datasets?|statistics|algorithms?|python|java(?:script)?|programming|code|coding|software|computer vision|nlp|cloud|database|sql|blockchain|internet|cyber ?security|iot|chatbots?|models?)\b/i;

/** Questions about the department itself are never general knowledge, even when they mention AI ("is there an AI club?"). */
const ABOUT_US = /\b(?:AD|NEXUS|KGiSL)\b|\b(?:your|department|dept|labs?|here|college|campus|clubs?|students?|staff|faculty|team|rooms?|events?|projects?)\b/i;

/** A general question about AI, data science or technology, answered from general knowledge when no records match. */
export function isGeneralQuestion(question: string): boolean {
  return !ABOUT_US.test(question) && (TECH.test(question) || DEFINITION.test(question));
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
