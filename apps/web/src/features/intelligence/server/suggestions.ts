/**
 * Suggested questions (SPEC 5.5): a few fixed introductory prompts, plus prompts drawn from current content, rotated
 * daily so the kiosk does not always show the same ones. Only real, published records are used.
 */
import type { Knowledge } from "./knowledge";

const FIXED = ["What are students building here?", "Who works in the AD lab?", "What is a large language model?"];

export function suggestionsFor(k: Knowledge, day: number): string[] {
  const pick = <T,>(list: T[]) => (list.length ? list[day % list.length] : null);
  const today = new Date(day * 86_400_000).toISOString().slice(0, 10);

  const pulse = k.pulse && !k.pulse.sample ? k.pulse.items : [];
  const upcoming = pulse.filter((i) => (i.endDate ?? i.date ?? "") >= today);
  const projects = (k.innovation?.projects ?? []).filter((p) => p.title.length <= 40); // long titles make poor chips
  const featuredProjects = projects.filter((p) => p.featured);
  const rooms = (k.space?.rooms ?? []).filter((r) => r.activities.length > 0);

  const event = pick(upcoming.length ? upcoming : pulse);
  const project = pick(featuredProjects.length ? featuredProjects : projects);
  const room = pick(rooms);

  return [
    event ? `Tell me about ${event.title}` : null,
    project ? `What is ${project.title}?` : null,
    room ? `What happens in ${room.name}?` : null,
    ...FIXED,
  ]
    .filter((s): s is string => Boolean(s))
    .slice(0, 6);
}
