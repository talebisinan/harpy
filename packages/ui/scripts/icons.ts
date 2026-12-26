/** Writes the icons into the style, where every element can use them: `bun packages/ui/scripts/icons.ts`. */
import { ICON_NAMES } from "../src/elements.ts";

/** Lines on a square of 24, two units thick. */
const LINES: Record<Exclude<(typeof ICON_NAMES)[number], "dot" | "half" | "pause" | "play" | "star-filled">, string> = {
  alert: "M12 5v8M12 18v.5",
  "arrow-left": "M20 12H4m7-7-7 7 7 7",
  "arrow-right": "M4 12h16m-7-7 7 7-7 7",
  bell: "M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  check: "m5 12.5 4.5 4.5L19 7.5",
  "chevron-down": "m6 9 6 6 6-6",
  "chevron-left": "m15 6-6 6 6 6",
  "chevron-right": "m9 6 6 6-6 6",
  "chevron-up": "m6 15 6-6 6 6",
  close: "M6 6l12 12M18 6 6 18",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  download: "M12 4v11m-5-5 5 5 5-5M4 20h16",
  edit: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  "eye-off": "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM4 20 20 4",
  file: "M6 3h8l5 5v13H6zM14 3v5h5",
  filter: "M4 6h16M7 12h10M10 18h4",
  folder: "M3 19V5h6l2 3h10v11z",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  info: "M12 11v7M12 6v.5",
  link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  menu: "M4 7h16M4 12h16M4 17h16",
  minus: "M5 12h14",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  plus: "M5 12h14M12 5v14",
  redo: "M15 5l5 5-5 5M20 10H9a5 5 0 0 0 0 10h3",
  ring: "M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5",
  send: "M12 20V4m-7 7 7-7 7 7",
  settings: "M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  star: "M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1L7.6 14 3 9.6l6.3-.8z",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  undo: "M9 5l-5 5 5 5M4 10h11a5 5 0 0 1 0 10h-3",
  upload: "M12 15V4M7 9l5-5 5 5M4 20h16",
  user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 3.5-6 8-6s8 2 8 6",
  users: "M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2 20c0-3.5 3-5 7-5s7 1.5 7 5M16 5a3.5 3.5 0 0 1 0 7M19 15.5c2 .8 3 2.3 3 4.5",
};
/** Filled areas instead of lines. */
const AREAS = {
  dot: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z",
  half: "M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 2v10a5 5 0 0 1 0-10z",
  pause: "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z",
  play: "M8 5v14l11-7z",
  "star-filled": "M12 2.5l3 6.3 6.8.9-5 4.8 1.3 6.9L12 18l-6.1 3.4 1.3-6.9-5-4.8 6.8-.9z",
};

const drawings = { ...LINES, ...AREAS };
const url = (name: (typeof ICON_NAMES)[number]) => {
  // A single stroke needs more weight to be seen.
  const width = name === "alert" || name === "info" ? 3 : 2.25;
  const how = name in AREAS ? "fill-rule='evenodd'" : `fill='none' stroke='%23000' stroke-width='${width}' stroke-linecap='round' stroke-linejoin='round'`;
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath ${how} d='${drawings[name]}'/%3E%3C/svg%3E")`;
};
await Bun.write(`${import.meta.dir}/../src/style/icons.css`, `/* Written by scripts/icons.ts. An app adds its own with a rule like those at the end. */
@layer harpy-style {
  :root {
${ICON_NAMES.map(name => `    --ui-icon-${name}: ${url(name)};`).join("\n")}
  }
${ICON_NAMES.map(name => `  [data-icon="${name}"] { --ui-icon: var(--ui-icon-${name}); }`).join("\n")}
}
`);
