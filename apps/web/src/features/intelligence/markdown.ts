/**
 * The small Markdown subset the answers use (SPEC 5.5, policy rule 6): paragraphs, "- " bullet lists, **bold**,
 * `code` and [S1] citations. Parsed into plain data and rendered as React elements, never as HTML, so model output
 * cannot inject markup. A paragraph that starts with the general-knowledge label is marked, so the screen can set it
 * apart from department facts (SPEC 5.3).
 */
import { GENERAL_LABEL } from "./labels";

export type Span = { t: "text"; v: string } | { t: "bold"; v: string } | { t: "code"; v: string } | { t: "cite"; n: number };

export type Block = { t: "p"; spans: Span[]; general: boolean } | { t: "ul"; items: Span[][]; general: boolean };

export function parseSpans(text: string): Span[] {
  const spans: Span[] = [];
  const re = /\*\*(.+?)\*\*|`([^`]+)`|[[(]S(\d+)[\])]/g; // small models sometimes write (S1)
  let at = 0;
  for (let m; (m = re.exec(text)); ) {
    if (m.index > at) spans.push({ t: "text", v: text.slice(at, m.index) });
    if (m[1] !== undefined) spans.push({ t: "bold", v: m[1] });
    else if (m[2] !== undefined) spans.push({ t: "code", v: m[2] });
    else spans.push({ t: "cite", n: Number(m[3]) });
    at = m.index + m[0].length;
  }
  if (at < text.length) spans.push({ t: "text", v: text.slice(at) });
  return spans;
}

const BULLET = /^\s*(?:[-*•]|\d+[.)])\s+/;

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let general = false; // a general-knowledge paragraph marks the list that follows it too
  for (const chunk of text.replace(/\r/g, "").split(/\n{2,}/)) {
    const lines = chunk.split("\n").filter((l) => l.trim() !== "");
    if (!lines.length) continue;
    let para: string[] = [];
    let items: Span[][] = [];
    const flushPara = () => {
      if (!para.length) return;
      let joined = para.join(" ").trim();
      general = joined.startsWith(GENERAL_LABEL); // any other paragraph returns to department facts
      if (general) joined = joined.slice(GENERAL_LABEL.length).trim();
      blocks.push({ t: "p", spans: parseSpans(joined), general });
      para = [];
    };
    const flushList = () => {
      if (!items.length) return;
      blocks.push({ t: "ul", items, general });
      items = [];
    };
    for (const line of lines) {
      if (BULLET.test(line)) {
        flushPara();
        items.push(parseSpans(line.replace(BULLET, "").trim()));
      } else {
        flushList();
        para.push(line.trim());
      }
    }
    flushPara();
    flushList();
  }
  return blocks;
}
