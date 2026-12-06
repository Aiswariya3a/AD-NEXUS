/** Line icons for the AD Space controls: one stroke weight on a 24-unit grid, like the homepage symbols. */
export default function ControlIcon({ name }: { name: "back" | "reset" | "zoomIn" | "zoomOut" | "space" | "people" | "activities" }) {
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
      {name === "space" && (
        <>
          <path d="M12 3.5 20 8v8l-8 4.5L4 16V8z" />
          <path d="M4 8l8 4.5L20 8M12 12.5v8" />
        </>
      )}
      {name === "people" && (
        <>
          <circle cx="9" cy="8.5" r="3" />
          <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
          <circle cx="16.5" cy="9.5" r="2.4" />
          <path d="M15.5 14.2c2.4-.2 4.4 1.3 5 4.3" />
        </>
      )}
      {name === "activities" && (
        <>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M4 9.5h16M8.5 3v4M15.5 3v4M8 13.5h3M8 16.5h6" />
        </>
      )}
    </svg>
  );
}
