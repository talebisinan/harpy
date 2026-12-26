import { ANY_OTHER, defineElement } from "./element.ts";

/** What something means. An app adds its own by setting the variables of `[data-tone="its-name"]`. */
const TONES = ["neutral", "accent", "success", "warning", "danger", ANY_OTHER] as const;
const GAPS = ["none", "tiny", "small", "medium", "large", "huge"] as const;
const ALIGN = ["start", "center", "end", "stretch", "baseline"] as const;

export const ICON_NAMES = [
  "alert", "arrow-left", "arrow-right", "bell", "calendar", "check", "chevron-down", "chevron-left", "chevron-right",
  "chevron-up", "close", "copy", "dot", "download", "edit", "external", "eye", "eye-off", "file", "filter", "folder", "half",
  "home", "info", "link", "menu", "minus", "more", "pause", "play", "plus", "redo", "ring", "search", "send", "settings",
  "star", "star-filled", "trash", "undo", "upload", "user", "users",
] as const;
const ICONS = [...ICON_NAMES, ANY_OTHER] as const;

export const button = defineElement({
  name: "button",
  tag: "button",
  summary: "Does something. Only with an icon and no text it is square, and needs an `aria-label`. `busy` turns the icon into a spinner.",
  options: { variant: ["neutral", "primary", "quiet", "link"], tone: TONES, size: ["small", "medium", "large"], icon: ICONS, busy: "boolean" },
  defaults: { type: "button" },
});

export const badge = defineElement({
  name: "badge",
  tag: "span",
  summary: "Says how something is doing, in a word or a number. `busy` makes its dot pulse.",
  options: { variant: ["soft", "solid", "plain"], tone: TONES, icon: ICONS, busy: "boolean" },
});

export const icon = defineElement({
  name: "icon",
  tag: "span",
  summary: "A small drawing in the color of the text. Give it `role=\"img\"`, `aria-label` and `aria-hidden={undefined}` if nothing next to it says the same.",
  options: { icon: ICONS, tone: TONES, size: ["small", "medium", "large"] },
  defaults: { "aria-hidden": "true" },
});

export const card = defineElement({
  name: "card",
  tag: "div",
  summary: "A surface for things that belong together. With `scroll`, its content scrolls once it is higher than the `max-height` you give it. With `as=\"button\"` or `as=\"a\"` all of it can be pressed, and `aria-pressed` or `aria-current` shows that it is chosen.",
  options: { variant: ["card", "panel", "flat"], tone: TONES, scroll: "boolean" },
});

export const callout = defineElement({
  name: "callout",
  tag: "div",
  summary: "A box that stands out, for a notice or a question with its answer.",
  options: { tone: TONES, icon: ICONS },
});

export const text = defineElement({
  name: "text",
  tag: "span",
  summary: "Text that is quieter, louder, smaller or larger than what is around it.",
  options: { tone: ["muted", ...TONES], size: ["small", "medium", "large", "huge"], weight: ["regular", "medium", "bold"], truncate: "boolean" },
});

export const stack = defineElement({
  name: "stack",
  tag: "div",
  summary: "One below the other.",
  options: { gap: GAPS, align: ALIGN },
});

export const row = defineElement({
  name: "row",
  tag: "div",
  summary: "Side by side, in several lines if there is no room.",
  options: { gap: GAPS, align: ALIGN, justify: ["start", "center", "end", "between"] },
});

export const grid = defineElement({
  name: "grid",
  tag: "div",
  summary: "As many equal columns as fit. `columns` says how wide they are at least.",
  options: { gap: GAPS, columns: ["narrow", "medium", "wide"] },
});

export const inputGroup = defineElement({
  name: "input-group",
  tag: "div",
  summary: "Makes a text field and what is in it, such as an icon or a button, look like one field.",
  options: {},
});

export const skeleton = defineElement({
  name: "skeleton",
  tag: "span",
  summary: "Keeps the place of a text that is still loading.",
  options: {},
  defaults: { "aria-hidden": "true" },
});

export const spinner = defineElement({
  name: "spinner",
  tag: "span",
  summary: "Turns while something is loading.",
  options: { size: ["small", "medium", "large"] },
  defaults: { role: "status", "aria-label": "Loading" },
});

export const layoutRoot = defineElement({
  name: "layout",
  tag: "div",
  summary: "The frame of an app: a sidebar, the content and maybe details beside it. On a narrow screen they follow each other. A page with details of its own puts a second one without a sidebar into `Layout.Main`.",
  options: {},
});
export const layoutSidebar = defineElement({ name: "layout-sidebar", tag: "div", summary: "Stays while the content scrolls.", options: {} });
export const layoutMain = defineElement({ name: "layout-main", tag: "main", summary: "The content. Give the one in a page `as=\"div\"`, because a document has one `<main>`.", options: {} });
export const layoutAside = defineElement({
  name: "layout-aside",
  tag: "aside",
  summary: "Details about what is chosen in the content. It stays while the content scrolls. With a `state`, it does not follow the content on a narrow screen: `open` covers everything, `closed` is not there. On a wide screen it is always there.",
  options: { state: ["open", "closed"] },
});
export const layoutBack = defineElement({
  name: "layout-back",
  tag: "a",
  summary: "Leads back from details that cover the content. It only shows while they do. Give it the `href` of the page without them, or `as=\"button\"`.",
  options: { icon: ICONS },
  defaults: { "data-icon": "arrow-left" },
});

export const navRoot = defineElement({ name: "nav", tag: "nav", summary: "Links to the parts of an app. Give it an `aria-label`.", options: {} });
export const navHeading = defineElement({ name: "nav-heading", tag: "h3", summary: "Names the links below it.", options: {} });
export const navItem = defineElement({ name: "nav-item", tag: "a", summary: "A link, or with `as=\"button\"` a button. `aria-current=\"page\"` marks the open one.", options: { icon: ICONS } });

export const listRoot = defineElement({ name: "list", tag: "ul", summary: "Entries below each other. `lines` puts lines between them instead of space.", options: { variant: ["rows", "lines"] } });
export const listItem = defineElement({ name: "list-item", tag: "li", summary: "An entry, with its content side by side. Put what should fill the space in a `Stack`.", options: {} });

export const timelineRoot = defineElement({ name: "timeline", tag: "ol", summary: "What happened, step by step, along a line.", options: {} });
export const timelineItem = defineElement({ name: "timeline-item", tag: "li", summary: "A step. It shows its number, or its icon.", options: { tone: TONES, icon: ICONS, busy: "boolean" } });

export const meterRoot = defineElement({
  name: "meter",
  tag: "div",
  summary: "How a whole is divided. Give it an `aria-label` that says it in words. For how far something is, use `Progress`.",
  options: { size: ["small", "medium", "large"] },
  defaults: { role: "img" },
});
export const meterSegment = defineElement({ name: "meter-segment", tag: "span", summary: "A share of the whole, in proportion to the values of the others.", options: { value: "number", tone: TONES } });

export interface ElementGroup {
  readonly name: string;
  readonly summary: string;
  readonly parts: Readonly<Record<string, ReturnType<typeof defineElement>>>;
}

/** All of them as they are exported, for the reference. */
export const elementGroups: readonly ElementGroup[] = [
  ...Object.entries({ Button: button, Badge: badge, Card: card, Callout: callout, Icon: icon, Text: text, Stack: stack, Row: row, Grid: grid, InputGroup: inputGroup, Skeleton: skeleton, Spinner: spinner })
    .map(([name, element]) => ({ name, summary: element.summary, parts: { "": element } })),
  { name: "Layout", summary: layoutRoot.summary, parts: { Root: layoutRoot, Sidebar: layoutSidebar, Main: layoutMain, Aside: layoutAside, Back: layoutBack } },
  { name: "Nav", summary: navRoot.summary, parts: { Root: navRoot, Heading: navHeading, Item: navItem } },
  { name: "List", summary: listRoot.summary, parts: { Root: listRoot, Item: listItem } },
  { name: "Timeline", summary: timelineRoot.summary, parts: { Root: timelineRoot, Item: timelineItem } },
  { name: "Meter", summary: meterRoot.summary, parts: { Root: meterRoot, Segment: meterSegment } },
];
