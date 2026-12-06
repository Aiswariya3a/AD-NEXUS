/** Line icons for the AD Space controls: one stroke weight on a 24-unit grid, like the homepage symbols. */
export default function ControlIcon({ name }: { name: "back" | "reset" | "zoomIn" | "zoomOut" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      {name === "back" && <path d="M15 5 8 12l7 7" />}
      {name === "reset" && (
        <>
          <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
          <path d="M4.5 4.5v3.8h3.8" />
          <circle cx="12" cy="12" r="1.6" />
        </>
      )}
      {name === "zoomIn" && (
        <>
          <circle cx="10.5" cy="10.5" r="6" />
          <path d="m15 15 4.5 4.5M10.5 8v5M8 10.5h5" />
        </>
      )}
      {name === "zoomOut" && (
        <>
          <circle cx="10.5" cy="10.5" r="6" />
          <path d="m15 15 4.5 4.5M8 10.5h5" />
        </>
      )}
    </svg>
  );
}
