/** An element on the way from the body to the anchor, as its position among its siblings. */
interface Step {
  readonly index: number;
  /** How far below the top of the window it was. */
  readonly top: number;
}

interface View {
  /** The way to an element in the middle of the window. */
  readonly anchor: readonly Step[];
  /** The parts of the page that were scrolled by themselves. */
  readonly parts: readonly { readonly element: Element; readonly top: number }[];
}

const LONGEST_WAIT_MS = 1_000;
/** Content that did not move for this long has arrived. */
const STILL_FRAMES = 10;
const INPUT = ["wheel", "touchstart", "pointerdown", "keydown"];
/** Where to look for something to hold on to, as parts of the window's height. A header often covers the top. */
const HEIGHTS = [0.5, 0.25, 0.75];

/**
 * Returns to what somebody was looking at. The browser does that for the page as a whole, but not in a part
 * that scrolls by itself, nor in content that takes a moment to reach its height, such as a very long list.
 */
export class ScrollPositions {
  /** By the key of the history entry. */
  readonly #views = new Map<string, View>();

  /** Remembers what is on screen now, and how far the parts around `elements` are scrolled. */
  keep(elements: readonly Element[]): void {
    const key = navigation.currentEntry?.key;
    if (key === undefined) return;
    const parts = [...new Set(elements.flatMap(partsAround))].map(element => ({ element, top: element.scrollTop }));
    this.#views.set(key, { anchor: findAnchor(), parts: parts.filter(({ top }) => top > 0) });
  }

  /** Holds on to what was on screen in this history entry until it has settled, or until somebody does something. */
  restore(key: string, signal: AbortSignal): void {
    const view = this.#views.get(key);
    if (view === undefined) return;
    for (const { element, top } of view.parts) element.scrollTo({ top, behavior: "instant" });
    const end = new AbortController();
    const isOver = AbortSignal.any([signal, end.signal, AbortSignal.timeout(LONGEST_WAIT_MS)]);
    for (const type of INPUT) addEventListener(type, () => end.abort(), { signal: isOver, passive: true, capture: true });
    let stillFor = 0;
    const follow = (): void => {
      if (isOver.aborted) return;
      stillFor = moveTo(view.anchor) ? 0 : stillFor + 1;
      if (stillFor < STILL_FRAMES) requestAnimationFrame(follow);
      else end.abort();
    };
    follow();
  }
}

/** Scrolls `element`, and every part of the page around it, to the top. The browser takes care of the page itself. */
export function scrollPartsToTop(element: Element): void {
  for (const part of partsAround(element)) if (part.scrollTop !== 0) part.scrollTo({ top: 0, behavior: "instant" });
}

/** `element` and everything around it, apart from the page as a whole. */
function partsAround(element: Element): Element[] {
  const parts: Element[] = [];
  for (let part: Element | null = element; part !== null && part !== document.scrollingElement; part = part.parentElement) parts.push(part);
  return parts;
}

function findAnchor(): readonly Step[] {
  const ways = HEIGHTS.map(part => wayTo(document.elementFromPoint(innerWidth / 2, innerHeight * part)));
  return ways.reduce((longest, way) => (way.length > longest.length ? way : longest));
}

function wayTo(element: Element | null): readonly Step[] {
  const way: Step[] = [];
  for (let node = element; node !== null && node !== document.body && node.parentElement !== null; node = node.parentElement) {
    way.unshift({ index: Array.prototype.indexOf.call(node.parentElement.children, node), top: node.getBoundingClientRect().top });
  }
  return way;
}

/** Returns whether something moved, or is still missing. */
function moveTo(anchor: readonly Step[]): boolean {
  let element: Element = document.body;
  let wanted: number | null = null;
  let isMissing = false;
  for (const { index, top } of anchor) {
    const next = element.children[index];
    isMissing = next === undefined;
    if (next === undefined) break;
    element = next;
    wanted = top;
  }
  if (wanted === null) return isMissing;
  const distance = element.getBoundingClientRect().top - wanted;
  if (Math.abs(distance) < 1) return isMissing;
  const scroller = scrollerOf(element);
  const before = scroller.scrollTop;
  scroller.scrollBy({ top: distance, behavior: "instant" });
  return isMissing || scroller.scrollTop !== before;
}

function scrollerOf(element: Element): Element {
  const page = document.scrollingElement ?? document.documentElement;
  for (let part = element.parentElement; part !== null && part !== page; part = part.parentElement) {
    if (part.scrollHeight > part.clientHeight && /auto|scroll/.test(getComputedStyle(part).overflowY)) return part;
  }
  return page;
}
