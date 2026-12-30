// Drawn on a 16 px grid, in one stroke.
const PATHS = {
  plus: "M3 8h10M8 3v10",
  minus: "M3 8h10",
  menu: "M2.5 4h11M2.5 8h11M2.5 12h11",
  close: "M4 4l8 8M12 4l-8 8",
  fit: "M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10",
  newStar: "M6.5 3c.5 3.2 1.8 4.5 5 5-3.2.5-4.5 1.8-5 5-.5-3.2-1.8-4.5-5-5 3.2-.5 4.5-1.8 5-5ZM13 1.5v4M11 3.5h4",
  galaxy: "M9.3 8a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0ZM8 4.4c2.6 0 4 1.7 4 3.6 0 3.4-2.8 5.8-6.2 5.8M8 11.6c-2.6 0-4-1.7-4-3.6 0-3.4 2.8-5.8 6.2-5.8",
  notebook: "M4 2h7.5A1.5 1.5 0 0 1 13 3.5v9a1.5 1.5 0 0 1-1.5 1.5H4ZM2.5 5H5M2.5 8H5M2.5 11H5M7.5 5.5h3",
  tidy: "M9.7 3.5a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0ZM5.2 12.5a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0ZM14.2 12.5a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0ZM7.2 5l-3 6M8.8 5l3 6",
  import: "M8 2v7.5M4.8 6.5 8 9.7l3.2-3.2M2.5 11v2.5h11V11",
  export: "M8 9.7V2.2M4.8 5.2 8 2l3.2 3.2M2.5 11v2.5h11V11",
  locked: "M3.5 7.5h9v6h-9ZM5.5 7.5V5a2.5 2.5 0 0 1 5 0v2.5",
  unlocked: "M3.5 7.5h9v6h-9ZM5.5 7.5V5a2.5 2.5 0 0 1 5 0",
  moon: "M13 9.8A5.5 5.5 0 1 1 6.2 3a4.5 4.5 0 0 0 6.8 6.8Z",
  pause: "M5.5 3.5v9M10.5 3.5v9",
  play: "M5 3l7.5 5L5 13Z",
  link: "M6.7 9.3a2.8 2.8 0 0 0 4 0l2.2-2.2a2.8 2.8 0 0 0-4-4l-.9.9M9.3 6.7a2.8 2.8 0 0 0-4 0L3.1 8.9a2.8 2.8 0 0 0 4 4l.9-.9",
  unlink: "M8 4l.9-.9a2.8 2.8 0 0 1 4 4L11.6 8.4M8 12l-.9.9a2.8 2.8 0 0 1-4-4L4.4 7.6M3 3l10 10",
  trash: "M2.5 4h11M6 4V2.5h4V4M4 4l.6 9a1 1 0 0 0 1 1h4.8a1 1 0 0 0 1-1L12 4M6.7 7v4M9.3 7v4",
  noDate: "M3.5 3.5h9a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1ZM5.5 2v3M10.5 2v3M6.3 7.8l3.4 3.4M9.7 7.8l-3.4 3.4",
};

/** Beside the text of a button, or alone in one that has an aria-label. */
export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
