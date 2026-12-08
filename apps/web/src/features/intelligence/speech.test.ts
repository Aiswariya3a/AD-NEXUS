import { describe, expect, it } from "vitest";
import { nextChunks, speakable } from "./speech";

describe("spoken answers", () => {
  it("says the words, not the citations, Markdown or labels", () => {
    expect(speakable("It is a **two-day** workshop [S1] (S2).")).toBe("It is a two-day workshop.");
    expect(speakable("General knowledge: LLMs predict text.")).toBe("LLMs predict text.");
    expect(speakable("- first point")).toBe("first point");
  });

  it("speaks only finished sentences while the answer streams, then the rest", () => {
    const first = "Buildathon 2 was a two-day event for student teams across the department!";
    const a = nextChunks(`${first} It was held in the works`, 0, false);
    expect(a.chunks).toEqual([first]);
    const b = nextChunks(`${first} It was held in the workshop`, a.next, true);
    expect(b.chunks).toEqual(["It was held in the workshop"]);
  });

  it("holds a short sentence back until the next one arrives, so it is never followed by a gap", () => {
    const a = nextChunks("Good question. Buildathon 2 was", 0, false);
    expect(a).toEqual({ chunks: [], next: 0 });
    const b = nextChunks("Good question. Buildathon 2 was a two-day event for student teams. ", a.next, false);
    expect(b.chunks).toEqual(["Good question. Buildathon 2 was a two-day event for student teams."]);
    expect(nextChunks("Sure.", 0, true).chunks).toEqual(["Sure."]); // the last words are always said
  });

  it("treats list lines as sentences", () => {
    expect(nextChunks("Highlights:\n- the first project built in the lab\n- the second project here\n", 0, true).chunks).toEqual([
      "Highlights: the first project built in the lab the second project here",
    ]);
  });

  it("splits a long sentence at a clause, otherwise at a space, keeping chunks short", () => {
    const clause = `${"The teams built prototypes for hospitals and water boards"}, ${"then presented them to a panel of mentors from the department and industry partners"}.`;
    expect(nextChunks(clause, 0, true).chunks).toEqual([
      "The teams built prototypes for hospitals and water boards,",
      "then presented them to a panel of mentors from the department and industry partners.",
    ]);
    const { chunks } = nextChunks(`${"word ".repeat(150).trim()}.`, 0, true);
    expect(chunks.every((c) => c.length <= 140)).toBe(true);
    expect(chunks.join(" ")).toBe(`${"word ".repeat(150).trim()}.`);
  });
});
