import { describe, expect, it } from "vitest";
import type { SpaceContent } from "../../ad-space/content/types";
import type { InnovationContent } from "../../innovation/content";
import type { PulseContent } from "../../pulse/content";
import { instantAnswer } from "./instant";
import { docsFrom, type Knowledge } from "./knowledge";
import { buildIndex } from "./retrieve";

const space = {
  version: 1,
  builtAt: "",
  rooms: [
    { id: "conf", name: "Conference Room", type: "Meeting room", purpose: "Meetings", capacity: 10, usedBy: null, activities: [] },
    { id: "ca", name: "Cohort A", type: "Cohort workspace", purpose: "Student workstations", capacity: 60, usedBy: null, activities: [{ title: "Teaching", description: "Classes.", when: null }] },
  ],
  people: [
    { id: "h", name: "Asha K", team: "AD", designation: "Head", room: "conf", photo: null, expertise: ["AI"], bio: null, github: null, expertiseSource: "typed" },
    { id: "t", name: "Ravi M", team: "AD", designation: "Innovation Engineer Trainee", room: "ca", photo: null, expertise: [], bio: null, github: null, expertiseSource: "typed" },
  ],
} as SpaceContent;
const innovation = {
  version: 1,
  builtAt: "",
  publications: [],
  projects: [
    { id: "p1", teamId: "T1", title: "CivicStruct – Building Safety", featured: false, order: null, domain: null, endUser: null, problem: null, solution: "I02 was selected because it finds cracks in photos. More text.", howItWorks: null, value: null, technologies: ["Python"], outcomes: null, contributors: ["Anu", "Bala"], github: null, demo: null, image: null, loop: null, video: "v.mp4" },
  ],
} as InnovationContent;
const pulse: PulseContent = {
  version: 1,
  builtAt: "",
  sample: false,
  categoryOrder: [],
  items: [{ id: "e", featured: true, category: "Workshops", title: "Buildathon 2", date: "2026-12-20", endDate: null, venue: "IT Tower", summary: "A coding workshop", details: null, participants: [], outcomes: null, images: [], video: null, links: [], registration: null }],
};
const docs = docsFrom(space, innovation, pulse);
const k: Knowledge = { docs, index: buildIndex(docs), space, innovation, pulse };
const ask = (q: string) => instantAnswer(q, k, "2026-12-15");

describe("prepared answers", () => {
  it("greets, thanks and explains itself without citing records", () => {
    expect(ask("Hello!")?.text).toMatch(/welcome/i);
    expect(ask("thank you")?.text).toMatch(/welcome/i);
    expect(ask("What can you do?")?.text).toMatch(/1 projects|Student projects/);
    expect(ask("hi")?.docs).toEqual([]);
  });

  it("answers about one named person, room, project or event from its record, citing it", () => {
    const person = ask("Who is Asha?")!;
    expect(person.text).toContain("**Asha K** is a Head in the AD team, based in the Conference Room [S1].");
    expect(person.docs.map((d) => d.id)).toEqual(["person:h"]);
    expect(ask("What happens in Cohort A?")!.text).toContain("- **Teaching**: classes");
    expect(ask("Where is the Conference Room?")!.text).toMatch(/^\*\*The Conference Room\*\* is a meeting room, with 10 seats/); // "meetings" isn't repeated
    const project = ask("What is CivicStruct?")!.text;
    expect(project).toContain("by Anu and Bala");
    expect(project).toContain("It finds cracks in photos."); // the sheet's "I02 was selected because" is not read out
    expect(ask("Tell me about Buildathon 2")!.text).toContain("It's coming up on 20 Dec 2026 at IT Tower");
  });

  it("answers team, project, event and room overviews with exact counts", () => {
    expect(ask("Who works here?")!.text).toContain("**2 people**");
    expect(ask("Who is the head of AD?")!.text).toContain("one Head: **Asha K**");
    expect(ask("What are students building?")!.text).toContain("Every one of them has a demo film");
    expect(ask("What events are coming up?")!.text).toContain("- **Buildathon 2**, 20 Dec 2026, IT Tower");
    expect(ask("What rooms are there?")!.text).toContain("**2 rooms**");
  });

  it("leaves everything else to the model", () => {
    expect(ask("What is machine learning?")).toBeNull();
    expect(ask("How does CivicStruct detect cracks so well in poor light?")).toBeNull();
    expect(ask("Is there a robotics club?")).toBeNull();
  });
});
