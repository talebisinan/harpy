import { definitions } from "../definitions.ts";
import { hostTag } from "../definition.ts";

const hosts = definitions.map(hostTag).join(", ");

/**
 * Only what the components need to work. It sits in the lowest layer, so any
 * style of the app wins without extra weight. The one exception is the
 * `!important` rule, which keeps `display: flex` from revealing closed parts.
 */
const BASE_STYLES = `@layer harpy {
  ${hosts} { display: contents; }
  [data-scope][hidden], [data-scope][popover]:not(:popover-open) { display: none !important; }
  :where([data-scope][popover]) {
    inset: auto; margin: 0; border: 0; padding: 0; width: auto; height: auto;
    max-width: none; max-height: none; overflow: visible; color: inherit; background: none;
  }
  /* Readable over the page before anybody styles it. The margin of a heading stays inside. */
  [popover] > [data-part="content"], [data-scope="toast"][data-part="root"] { display: flow-root; color: CanvasText; background: Canvas; }
  [data-part="backdrop"], :is([data-scope="dialog"], [data-scope="drawer"])[data-part="positioner"] { position: fixed; inset: 0; }
  [data-scope="dialog"][data-part="positioner"] { display: grid; place-items: center; overflow: auto; }
  [data-scope="drawer"][data-part="positioner"] { display: flex; align-items: flex-end; }
  /* A panel in a Viewport is part of the page. One in an Item floats below it. */
  [data-scope="navigation-menu"][data-part="item"] { position: relative; }
  [data-scope="navigation-menu"][data-part="item"] > [data-part="content"] {
    position: absolute; top: 100%; z-index: 1; width: max-content; color: CanvasText; background: Canvas;
  }
  [data-scope="toast-region"][data-part="root"] {
    position: fixed; inset: auto 1rem 1rem auto; display: grid; gap: 0.5rem; pointer-events: auto;
  }
}`;

/** How long a feature may take to appear before a component without code counts as a mistake. */
const CHECK_AFTER_MS = 2000;
let isInstalled = false;

export function installPageSupport(): void {
  if (isInstalled) return;
  isInstalled = true;
  const style = document.createElement("style");
  style.textContent = BASE_STYLES;
  // First in the document, because the order in which layers appear decides which one wins.
  document.head.prepend(style);
  setTimeout(warnAboutMissing, CHECK_AFTER_MS);
}

/** A component whose page code was not imported shows up but does nothing, which is hard to find out. */
function warnAboutMissing(): void {
  const names = new Set([...document.querySelectorAll(":not(:defined)")]
    .map(({ localName }) => localName)
    .filter(name => name.startsWith("harpy-")));
  for (const name of names) {
    console.warn(`harpy: <${name}> does nothing yet. Import "@harpy/ui/page/${name.slice("harpy-".length)}" in the page's script`);
  }
}
