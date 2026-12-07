/** The four MVP modules (SPEC §3). `href` is null until the module is built, so the homepage can say so honestly. */
export interface ModuleEntry {
  id: "intelligence" | "pulse" | "innovation" | "space";
  label: string;
  href: string | null;
}

export const MODULES: readonly ModuleEntry[] = [
  { id: "intelligence", label: "AD Intelligence", href: "/intelligence" },
  { id: "pulse", label: "AD Pulse", href: "/pulse" },
  { id: "innovation", label: "AD Innovation", href: "/innovation" },
  { id: "space", label: "AD Space", href: "/space" },
];
