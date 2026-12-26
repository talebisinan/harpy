import { elementAt, pathTo, type Path } from "./still.ts";

/** Which elements inside a container are scrolled, itself included, and how far. Plain data. */
export type ScrollPositions = readonly (readonly [path: Path, left: number, top: number])[];

export function scrollPositionsIn(container: Element): ScrollPositions {
  return [container, ...container.querySelectorAll("*")].filter(({ scrollTop, scrollLeft }) => scrollTop !== 0 || scrollLeft !== 0)
    .map(element => [pathTo(element, container), element.scrollLeft, element.scrollTop]);
}

export function scrollTo(container: Element, positions: ScrollPositions): void {
  for (const [path, left, top] of positions) elementAt(path, container)?.scrollTo({ left, top, behavior: "instant" });
}

/** Remembers what is scrolled. The result scrolls whatever is at the same places by then. */
export function scrolledIn(container: Element): () => void {
  const positions = scrollPositionsIn(container);
  return () => scrollTo(container, positions);
}
