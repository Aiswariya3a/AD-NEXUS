import { describe, expect, it } from "vitest";
import type { SpaceContent } from "../../ad-space/content/types";
import type { PulseContent, PulseItem } from "../../pulse/content";
import { docsFrom, overviewsFor, overviewsFrom } from "./knowledge";
import { GENERAL_LABEL, buildMessages, groundedQuestion, isGeneralQuestion, relevantTo, retrievalQueries } from "./policy";
import { mockAnswer, selectProvider } from "./providers";
import { buildIndex, search, tokenize, type KnowledgeDoc } from "./retrieve";

const doc = (id: string, title: string, text: string): KnowledgeDoc => ({ id, kind: "project", title, detail: null, text });

describe("retrieval", () => {
  const index = buildIndex([
    doc("a", "Water contamination prediction", "Problem: contamination spreads through the water network. Solution: predict the source."),
    doc("b", "Breath analyser", "Solution: a handheld breath analyser with a chemical sensor array."),
    doc("c", "Medicine inventory", "Solution: suggest medicine transfers between hospitals."),
  ]);

  it("folds plurals and drops stop words", () => {
    expect(tokenize("What are the projects in the labs?")).toEqual(["project", "lab"]);
    expect(tokenize("Buildathon 2 in 2026")).toEqual(["buildathon", "2026"]);
  });

  it("ranks the record that matches best first", () => {
    expect(search(index, "how is water contamination predicted")[0].doc.id).toBe("a");
    expect(search(index, "breath sensor")[0].doc.id).toBe("b");
  });

  it("returns nothing for an unrelated question", () => {
    expect(search(index, "what is the capital of France")).toEqual([]);
  });
});

describe("knowledge base", () => {
  const space = {
    version: 1,
    builtAt: "",
    rooms: [{ id: "cohort-a", name: "Cohort A", type: "Cohort workspace", purpose: "Student workstations", capacity: 60, usedBy: null, activities: [] }],
    people: [
      { id: "p1", name: "Asha K", team: "AD", designation: "Mentor", room: "cohort-a", photo: null, expertise: ["Python"], bio: null, github: null, expertiseSource: "typed" },
    ],
  } as SpaceContent;
  const item = { id: "x", featured: false, category: "Events", title: "Open day", date: "2027-01-16", endDate: null, venue: null, summary: "S", details: null, participants: [], outcomes: null, images: [], video: null, links: [], registration: null } as PulseItem;

  it("lists people in their room and leaves empty fields out", () => {
    const docs = docsFrom(space, null, null);
    expect(docs.find((d) => d.id === "room:cohort-a")!.text).toContain("People based here: Asha K");
    expect(docs.find((d) => d.id === "room:cohort-a")!.text).not.toContain("Used by");
    expect(docs.find((d) => d.id === "person:p1")!.detail).toBe("Mentor · Cohort A");
  });

  it("gives broad questions an overview: everyone, every project, every room, what's coming up", () => {
    const pulse: PulseContent = { version: 1, builtAt: "", sample: false, categoryOrder: [], items: [item, { ...item, id: "y", title: "Old talk", date: "2026-01-02" }] };
    const o = overviewsFrom(space, null, pulse, "2026-12-08");
    expect(o.people!.text).toContain("1 people");
    expect(o.people!.text).toContain("- Asha K, Mentor, Cohort A");
    expect(o.people!.text).toContain("By role: 1 Mentor.");
    expect(o.projects).toBeNull(); // nothing published, nothing claimed
    expect(o.events.text).toContain("Upcoming:\n- Open day (Events), 16 Jan 2027\nRecent:\n- Old talk (Events), 2 Jan 2026");
    expect(overviewsFor("How many people work here?", o).map((d) => d.id)).toEqual(["overview:people"]);
    expect(overviewsFor("What events are coming up?", o).map((d) => d.id)).toEqual(["overview:events"]);
    expect(overviewsFor("Tell me about the breath analyser", o)).toEqual([]);
    expect(overviewsFrom(null, null, null, "2026-12-08").events.text).toContain("no published department activities");
  });

  it("never takes sample Pulse content as fact", () => {
    const pulse = (sample: boolean): PulseContent => ({ version: 1, builtAt: "", sample, categoryOrder: [], items: [item] });
    expect(docsFrom(null, null, pulse(true))).toHaveLength(0);
    expect(docsFrom(null, null, pulse(false))).toHaveLength(1);
  });
});

describe("answer policy", () => {
  it("grounds the latest question in numbered records and says when none matched", () => {
    expect(groundedQuestion("Q?", [doc("a", "T", "Fact")])).toContain("[S1]\nFact");
    expect(groundedQuestion("Q?", [])).toContain("No AD NEXUS records matched");
    expect(groundedQuestion("Q?", [])).not.toContain("--- AD NEXUS records ---");
    const m = buildMessages([{ role: "user", content: "Hi" }], []);
    expect(m[0].role).toBe("system");
    expect(m[0].content).toContain(GENERAL_LABEL);
  });

  it("tells general technology questions from questions about the department", () => {
    expect(isGeneralQuestion("What is a neural network?")).toBe(true);
    expect(isGeneralQuestion("How do large language models work?")).toBe(true);
    expect(isGeneralQuestion("Is there an AI club?")).toBe(false);
    expect(isGeneralQuestion("Does the AD department have a robotics club?")).toBe(false);
    expect(isGeneralQuestion("hi")).toBe(false);
  });

  it("keeps only records that mention the whole topic of a what-is question", () => {
    const docs = [doc("a", "Multimodal machine control", "A climbing rover."), doc("b", "Attack forecasting", "Machine learning on network traffic.")];
    expect(relevantTo("What is machine learning?", docs).map((d) => d.id)).toEqual(["b"]);
    expect(relevantTo("Tell me about the rover", docs)).toHaveLength(2); // other questions keep what search found
  });

  it("searches a short follow-up alone first, then with the question before it", () => {
    const h = (last: string) => [
      { role: "user" as const, content: "Tell me about the breath analyser project" },
      { role: "assistant" as const, content: "…" },
      { role: "user" as const, content: last },
    ];
    expect(retrievalQueries(h("who built it?"))).toEqual(["who built it?", "Tell me about the breath analyser project who built it?"]);
    expect(retrievalQueries(h("What do the students in Cohort A work on these days?"))).toHaveLength(1);
    expect(retrievalQueries(h("What is the capital of France?"))).toEqual(["What is the capital of France?"]);
    expect(retrievalQueries(h("Tell me more"))).toHaveLength(2);
  });
});

describe("providers", () => {
  it("mock answers only from records, citing them, and admits when it has none", () => {
    expect(mockAnswer([doc("a", "Breath analyser", "Solution: a handheld breath analyser.")])).toContain("**Breath analyser**: a handheld breath analyser. [S1]");
    expect(mockAnswer([])).toContain("does not currently contain");
  });

  it("is unavailable rather than faked when no model is configured or reachable", async () => {
    expect((await selectProvider({})).provider).toBeNull();
    expect((await selectProvider({ INTELLIGENCE_PROVIDER: "mock" })).provider?.id).toBe("mock");
    const down = await selectProvider({ OLLAMA_URL: "http://127.0.0.1:9", OLLAMA_MODEL: "m" });
    expect(down.provider).toBeNull();
    expect(down.mode).toBe("auto");
  });
});

describe("answer text", async () => {
  const { parseBlocks, parseSpans } = await import("../markdown");

  it("reads bold, code and citations as spans, never as markup", () => {
    expect(parseSpans("A **b** `c` [S2] <i>x</i>")).toEqual([
      { t: "text", v: "A " },
      { t: "bold", v: "b" },
      { t: "text", v: " " },
      { t: "code", v: "c" },
      { t: "text", v: " " },
      { t: "cite", n: 2 },
      { t: "text", v: " <i>x</i>" },
    ]);
  });

  it("reads (S1) as a citation too", () => {
    expect(parseSpans("Fact (S1).")).toEqual([{ t: "text", v: "Fact " }, { t: "cite", n: 1 }, { t: "text", v: "." }]);
  });

  it("separates paragraphs and lists, and marks general knowledge with the list after it", () => {
    const blocks = parseBlocks("Fact [S1].\n\nGeneral knowledge: LLMs predict text.\n- one\n- two\n\nBack to facts.");
    expect(blocks.map((b) => [b.t, b.general])).toEqual([
      ["p", false],
      ["p", true],
      ["ul", true],
      ["p", false],
    ]);
    expect(blocks[1]).toMatchObject({ spans: [{ t: "text", v: "LLMs predict text." }] });
  });
});
