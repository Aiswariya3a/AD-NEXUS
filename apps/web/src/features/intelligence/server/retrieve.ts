/**
 * Keyword retrieval (BM25) over the kiosk's knowledge records. Pure and synchronous, so it is easy to test; the
 * index is small (tens to hundreds of records) and is rebuilt whenever the content files change.
 */
import type { SourceKind } from "../protocol";

export interface KnowledgeDoc {
  id: string;
  kind: SourceKind;
  title: string;
  detail: string | null;
  /** the facts given to the model, as plain labelled lines */
  text: string;
}

const STOP = new Set(
  (
    "a an and are as at be but by can could did do does for from has have how i if in into is it its me my of on or " +
    "our please s so tell than that the their them then there these they this to us was we were what when where " +
    "which who whom why will with would you your about any some show give know more " +
    // words true of every record: matching on them alone finds unrelated records ("does the AD department have a club?")
    "ad nexus department dept lab kgisl college school innovation"
  ).split(" "),
);

/** Lower-case words with simple plural folding ("projects" -> "project"); stop words dropped. */
export function tokenize(text: string): string[] {
  return (text.toLowerCase().normalize("NFKD").match(/[a-z0-9]+/g) ?? [])
    .filter((w) => !STOP.has(w) && !/^\d{1,2}$/.test(w)) // "2" in "Buildathon 2" would match every "Engineer 2"
    .map((w) => (w.length > 4 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w));
}

interface Indexed {
  doc: KnowledgeDoc;
  tf: Map<string, number>;
  length: number;
}

export interface Index {
  docs: Indexed[];
  df: Map<string, number>;
  avgLength: number;
}

const TITLE_WEIGHT = 3; // a word in the title counts as three in the text

export function buildIndex(docs: KnowledgeDoc[]): Index {
  const df = new Map<string, number>();
  const indexed = docs.map((doc) => {
    const tf = new Map<string, number>();
    const words = [...Array(TITLE_WEIGHT).fill(tokenize(doc.title)).flat(), ...tokenize(doc.text)];
    for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
    for (const w of tf.keys()) df.set(w, (df.get(w) ?? 0) + 1);
    return { doc, tf, length: words.length };
  });
  const avgLength = indexed.reduce((s, d) => s + d.length, 0) / Math.max(indexed.length, 1);
  return { docs: indexed, df, avgLength };
}

const K1 = 1.2;
const B = 0.75;
const RELATIVE_CUTOFF = 0.35; // records scoring under this share of the best one are not relevant enough
const MIN_SCORE = 1.0;

/** The records that best match the question, best first; empty when nothing matches well enough. */
export function search(index: Index, query: string, limit = 5): { doc: KnowledgeDoc; score: number }[] {
  const terms = [...new Set(tokenize(query))];
  if (!terms.length || !index.docs.length) return [];
  const n = index.docs.length;
  const scored = index.docs.map((d) => {
    let score = 0;
    for (const t of terms) {
      const f = d.tf.get(t);
      if (!f) continue;
      const df = index.df.get(t) ?? 0;
      const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
      score += (idf * f * (K1 + 1)) / (f + K1 * (1 - B + (B * d.length) / index.avgLength));
    }
    return { doc: d.doc, score };
  });
  const best = Math.max(...scored.map((s) => s.score));
  if (best < MIN_SCORE) return [];
  return scored
    .filter((s) => s.score >= best * RELATIVE_CUTOFF)
    .sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title))
    .slice(0, limit);
}
