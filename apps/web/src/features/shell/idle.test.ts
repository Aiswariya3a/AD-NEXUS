import { describe, expect, it } from "vitest";
import { HOME_AFTER_MS, STANDBY_AFTER_MS, hasUnsentInput, idleAction } from "./idle";

const away = { atHome: false, inStandby: false, held: false };
const home = { atHome: true, inStandby: false, held: false };

describe("idleAction", () => {
  it("returns to the homepage after 2 minutes, then standby after one more minute", () => {
    expect(HOME_AFTER_MS).toBe(120_000);
    expect(STANDBY_AFTER_MS).toBe(180_000);
    expect(idleAction(119_999, away)).toBe("none");
    expect(idleAction(120_000, away)).toBe("goHome");
    expect(idleAction(179_999, home)).toBe("none");
    expect(idleAction(180_000, home)).toBe("standby");
  });

  it("does not send the homepage home again", () => {
    expect(idleAction(150_000, home)).toBe("none");
  });

  it("never acts while held or already in standby", () => {
    expect(idleAction(10 * 60_000, { ...away, held: true })).toBe("none");
    expect(idleAction(10 * 60_000, { ...home, inStandby: true })).toBe("none");
  });
});

describe("hasUnsentInput", () => {
  const root = (html: string) => {
    const fields: { value: string }[] = [];
    const node = {
      querySelector: (sel: string) => (sel === "[data-idle-hold]" && html.includes("data-idle-hold") ? {} : null),
      querySelectorAll: () => fields,
    };
    return { node: node as unknown as ParentNode, fields };
  };

  it("holds while a typed question has not been sent", () => {
    const { node, fields } = root("");
    expect(hasUnsentInput(node)).toBe(false);
    fields.push({ value: "   " });
    expect(hasUnsentInput(node)).toBe(false);
    fields.push({ value: "What is AD NEXUS?" });
    expect(hasUnsentInput(node)).toBe(true);
  });

  it("holds when a component marks itself with data-idle-hold", () => {
    expect(hasUnsentInput(root("<div data-idle-hold>").node)).toBe(true);
  });
});
