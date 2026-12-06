import type { ModuleEntry } from "./modules";

/**
 * PROVISIONAL module symbols: one stroke weight and a shared 48-unit grid (DESIGN.md §3: consistent icon
 * geometry). Final symbols belong to the pending brand work.
 */
export default function ModuleIcon({ id }: { id: ModuleEntry["id"] }) {
  return (
    <svg viewBox="0 0 48 48" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth={2.2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {id === "intelligence" && (
        // connected nodes: a small network
        <>
          <circle cx="24" cy="11" r="3.5" />
          <circle cx="11" cy="32" r="3.5" />
          <circle cx="37" cy="32" r="3.5" />
          <circle cx="24" cy="26" r="2.5" />
          <path d="M24 14.5v9M21.8 27.6 14 30.4M26.2 27.6 34 30.4M14.3 30 21.3 13.6M33.7 30 26.7 13.6M14.5 32h19" />
        </>
      )}
      {id === "pulse" && (
        // a signal pulse inside a ring
        <>
          <circle cx="24" cy="24" r="17" opacity="0.55" />
          <path d="M8 25h8l3.5-8 5 15 4-11 2.5 4H40" />
        </>
      )}
      {id === "innovation" && (
        // a hexagon with a spark at its centre
        <>
          <path d="M24 6.5 39.2 15.2v17.6L24 41.5 8.8 32.8V15.2Z" opacity="0.55" />
          <path d="M24 15v5M24 28v5M15 24h5M28 24h5M18.6 18.6l2.8 2.8M26.6 26.6l2.8 2.8M29.4 18.6l-2.8 2.8M21.4 26.6l-2.8 2.8" />
        </>
      )}
      {id === "space" && (
        // an isometric floor block
        <>
          <path d="M24 9 40 18 24 27 8 18Z" />
          <path d="M8 18v12l16 9 16-9V18M24 27v12" opacity="0.7" />
        </>
      )}
    </svg>
  );
}
