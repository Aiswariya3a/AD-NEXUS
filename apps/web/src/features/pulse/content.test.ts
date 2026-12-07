import { describe, expect, it } from "vitest";
import { arrange, formatDates, isRich, isUpcoming, localDay, type PulseItem } from "./content";

const item = (over: Partial<PulseItem>): PulseItem => ({
  id: "x",
  featured: false,
  category: "Events",
  title: "T",
  date: null,
  endDate: null,
  venue: null,
  summary: null,
  details: null,
  participants: [],
  outcomes: null,
  images: [],
  video: null,
  links: [],
  registration: null,
  ...over,
});

describe("arrange", () => {
  const order = ["Achievements", "Events", "Workshops"];

  it("puts featured items apart, newest first", () => {
    const { featured, bands } = arrange(
      [
        item({ id: "a", featured: true, date: "2026-01-01" }),
        item({ id: "b", featured: true, date: "2026-03-01" }),
        item({ id: "c", date: "2026-02-01" }),
      ],
      order,
    );
    expect(featured.map((i) => i.id)).toEqual(["b", "a"]);
    expect(bands.flatMap((b) => b.items.map((i) => i.id))).toEqual(["c"]);
  });

  it("groups by category in the given order, unknown categories last and alphabetical", () => {
    const { bands } = arrange(
      [
        item({ id: "1", category: "Zines" }),
        item({ id: "2", category: "Workshops" }),
        item({ id: "3", category: "Alumni" }),
        item({ id: "4", category: "Achievements" }),
      ],
      order,
    );
    expect(bands.map((b) => b.category)).toEqual(["Achievements", "Workshops", "Alumni", "Zines"]);
  });

  it("sorts newest first within a category, undated items last", () => {
    const { bands } = arrange(
      [
        item({ id: "old", date: "2025-05-01" }),
        item({ id: "none" }),
        item({ id: "new", date: "2026-05-01" }),
        item({ id: "future", date: "2027-01-01" }),
      ],
      order,
    );
    expect(bands[0].items.map((i) => i.id)).toEqual(["future", "new", "old", "none"]);
  });
});

describe("isUpcoming", () => {
  it("counts today and later, and a running multi-day event", () => {
    expect(isUpcoming(item({ date: "2026-12-06" }), "2026-12-06")).toBe(true);
    expect(isUpcoming(item({ date: "2026-12-05" }), "2026-12-06")).toBe(false);
    expect(isUpcoming(item({ date: "2026-12-05", endDate: "2026-12-07" }), "2026-12-06")).toBe(true);
    expect(isUpcoming(item({}), "2026-12-06")).toBe(false);
  });

  it("uses the local calendar day", () => {
    expect(localDay(new Date(2026, 0, 9, 23, 30))).toBe("2026-01-09");
  });
});

describe("formatDates", () => {
  it("writes single days and ranges compactly", () => {
    expect(formatDates("2027-01-16")).toBe("16 Jan 2027");
    expect(formatDates("2027-02-06", "2027-02-07")).toBe("6–7 Feb 2027");
    expect(formatDates("2026-11-30", "2026-12-02")).toBe("30 Nov – 2 Dec 2026");
    expect(formatDates("2026-12-30", "2027-01-02")).toBe("30 Dec 2026 – 2 Jan 2027");
    expect(formatDates(null)).toBeNull();
  });
});

describe("isRich", () => {
  it("opens the full view only for items with more to show", () => {
    expect(isRich(item({ summary: "short" }))).toBe(false);
    expect(isRich(item({ participants: ["A"] }))).toBe(true);
    expect(isRich(item({ images: ["a.jpg", "b.jpg"] }))).toBe(true);
  });
});
