import { NEAR_SCREEN, type NodeId } from "@harpy/protocol";
import type { Owner } from "./copy.ts";

/** One screen in each direction, so that scrolling usually finds everything ready. */
const MARGIN = "100% 0px";

interface Watched {
  readonly owner: Owner;
  readonly id: NodeId;
  isNear: boolean;
}

const watched = new WeakMap<Element, Watched>();
let observer: IntersectionObserver | null = null;

/** Tells `owner` when `element` comes near the screen and when it leaves, with its height, or 0 while that is only assumed. */
export function watchNearScreen(element: Element, owner: Owner, id: NodeId): void {
  watched.set(element, { owner, id, isNear: false });
  // `scrollMargin` does the same for scrolling parts of the page. Browsers without it react a little later there.
  observer ??= new IntersectionObserver(report, { rootMargin: MARGIN, scrollMargin: MARGIN } as IntersectionObserverInit);
  observer.observe(element);
}

function report(entries: readonly IntersectionObserverEntry[]): void {
  for (const { target, isIntersecting, boundingClientRect } of entries) {
    const known = watched.get(target);
    if (known === undefined) continue;
    if (!target.isConnected) observer!.unobserve(target);
    // The first report comes for every element, and says nothing new about those far away.
    else if (known.isNear !== isIntersecting) {
      known.isNear = isIntersecting;
      const { top, height } = boundingClientRect;
      known.owner.dispatch(known.id, {
        type: NEAR_SCREEN,
        near: isIntersecting,
        height: realHeight(target, height),
        ...(isIntersecting && height > 0 && { visibleFrom: within(-top / height), visibleTo: within((innerHeight - top) / height) }),
      });
    }
  }
}

function within(position: number): number {
  return Math.min(Math.max(position, 0), 1);
}

/**
 * The height of `element`, or 0 if what is in it was never laid out and `reported` is only the one its style assumes.
 * Chrome prepares content far away from the screen. Firefox and Safari still skip some that is already near.
 */
function realHeight(element: Element, reported: number): number {
  const assumed = /([\d.]+)px$/.exec(getComputedStyle(element).getPropertyValue("contain-intrinsic-height"));
  if (assumed === null || Math.abs(Number(assumed[1]) - reported) >= 1) return reported;
  // The report can be older than the first layout, so an assumed height is looked up again.
  const isSkipped = element.firstElementChild?.checkVisibility({ contentVisibilityAuto: true }) === false;
  return isSkipped ? 0 : element.getBoundingClientRect().height;
}
