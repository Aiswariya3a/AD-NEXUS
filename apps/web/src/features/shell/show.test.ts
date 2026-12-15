import { describe, expect, it } from "vitest";
import { PICK_SWEEP, SHOW, pickSequence } from "./show";

describe("the self-running show", () => {
  it("sweeps round the symbols and lands on the module it opens", () => {
    const order = ["space", "intelligence", "pulse", "innovation"];
    const seq = pickSequence(order, "pulse");
    expect(seq).toHaveLength(PICK_SWEEP.length);
    expect(seq.at(-1)).toBe("pulse");
    for (let i = 1; i < seq.length; i++) expect(order.indexOf(seq[i])).toBe((order.indexOf(seq[i - 1]) + 1) % order.length);
  });

  it("opens the project wall first and longest", () => {
    expect(SHOW[0].id).toBe("innovation");
    expect(Math.max(...SHOW.map((s) => s.ms))).toBe(SHOW[0].ms);
  });
});
