import type { AgentTool } from "./agent-tools.ts";
import { offerTool } from "./browser-agents.ts";
import type { FeaturePage, MountOptions, Unmount } from "./feature-page.ts";
import type { FeatureDefinition } from "./feature.ts";
import { sortRoutes, type Route } from "./path.ts";
import { scrollPartsToTop, ScrollPositions } from "./scroll-positions.ts";

type AnyFeature = FeatureDefinition<any>;

/** An element that shows whichever of its features fits the address best. */
interface Place {
  readonly container: Element;
  /** The best match comes first. */
  readonly routes: readonly Route<AnyFeature>[];
  readonly options: MountOptions;
  current: { readonly feature: AnyFeature; readonly unmount: Unmount } | null;
}

/**
 * Shows the features that belong to the page's address. The browser does the rest: links, history,
 * scroll positions and the focus. One without the Navigation API loads each page from the server instead.
 * `serveApp` leaves this file out of apps without routes.
 */
export class Router {
  readonly #page: FeaturePage;
  readonly #places = new Set<Place>();
  readonly #positions = new ScrollPositions();
  readonly #prepared = new Set<AnyFeature>();
  #shown: Promise<unknown> = Promise.resolve();
  /** Aborts when the page moves on to another address. */
  #leaving = new AbortController();
  #offer: AbortController | null = null;

  constructor(page: FeaturePage) {
    this.#page = page;
    globalThis.navigation?.addEventListener("navigate", event => this.#intercept(event));
    // Before a click, or as a finger touches the link.
    document.addEventListener("pointerover", ({ target }) => this.#prepare(target as Element), { passive: true });
  }

  mount(features: readonly AnyFeature[], container: Element, options: MountOptions): () => void {
    const place: Place = { container, routes: sortRoutes(features), options, current: null };
    this.#places.add(place);
    void this.#enter(place, location.pathname);
    this.#offerNavigation();
    return () => {
      this.#places.delete(place);
      place.current?.unmount();
      place.current = null;
      this.#offerNavigation();
    };
  }

  /** Follows the page to another address. */
  visit(address: string): void {
    this.#leaving.abort();
    this.#leaving = new AbortController();
    const { pathname } = new URL(address);
    // Before they learn the new address, which is not for them.
    for (const place of this.#places) this.#leave(place, pathname);
    this.#shown = Promise.all([this.#page.visit(address), ...Array.from(this.#places, place => this.#enter(place, pathname))]);
  }

  /** Loads what the link around `target` leads to, so that a server far away has a head start. */
  #prepare(target: Element): void {
    const link = target.closest<HTMLAnchorElement>("a[href]");
    if (link === null || link.origin !== location.origin || !this.#has(link.pathname)) return;
    for (const place of this.#places) {
      const feature = find(place, link.pathname);
      if (feature === undefined || this.#prepared.has(feature)) continue;
      this.#prepared.add(feature);
      if (feature !== place.current?.feature) this.#page.prepare(feature);
    }
  }

  #intercept(event: NavigateEvent): void {
    const { canIntercept, hashChange, downloadRequest, formData, navigationType, destination } = event;
    if (!canIntercept || hashChange || downloadRequest !== null || formData || navigationType === "reload") return;
    this.#positions.keep(Array.from(this.#places, ({ container }) => container));
    const { pathname } = new URL(destination.url);
    // Anything else, such as signing out, is up to the server.
    if (!this.#has(pathname)) return;
    const isSamePath = pathname === location.pathname;
    const previous = new Map(Array.from(this.#places, place => [place, place.current?.feature]));
    event.intercept({
      // The address has changed by now, so `visit` was called.
      handler: async () => {
        await this.#shown;
        for (const [place, feature] of previous) {
          // A list next to the page stays where it is when somebody chooses something in it.
          if (!isSamePath && (place.routes.length > 1 || place.current?.feature !== feature)) scrollPartsToTop(place.container);
        }
        if (navigationType !== "traverse") return;
        // After the browser has done the same.
        void navigation.transition?.finished.then(() => this.#positions.restore(destination.key, this.#leaving.signal), () => {});
      },
      // Somebody may be typing into the search field that changes the address.
      ...(isSamePath && { focusReset: "manual" }),
      ...(isSamePath && navigationType !== "traverse" && { scroll: "manual" }),
    });
  }

  #has(pathname: string): boolean {
    return this.#routes().some(({ path }) => !path.isCatchAll && path.match(pathname) !== null);
  }

  #routes(): Route<AnyFeature>[] {
    return Array.from(this.#places).flatMap(({ routes }) => routes);
  }

  #leave(place: Place, pathname: string): void {
    const next = find(place, pathname);
    if (place.current === null || next === place.current.feature) return;
    // The next screen replaces this one in one frame, so nobody sees an empty page.
    place.current.unmount({ leavesContent: next !== undefined });
    place.current = null;
  }

  /** Resolves once the feature shows. */
  #enter(place: Place, pathname: string): Promise<void> | undefined {
    const feature = find(place, pathname);
    if (place.current !== null) return undefined;
    if (feature === undefined) return void place.container.replaceChildren();
    return new Promise(resolve => {
      place.current = { feature, unmount: this.#page.mount(feature, place.container, place.options, resolve) };
    });
  }

  /** Offers the agent in the browser a way to every page, once all places are known. */
  #offerNavigation(): void {
    this.#offer?.abort();
    const offer = (this.#offer = new AbortController());
    queueMicrotask(() => {
      if (!offer.signal.aborted && this.#places.size > 0) offerTool(this.#navigationTool(), offer.signal);
    });
  }

  #navigationTool(): AgentTool {
    const pages = this.#routes().filter(({ path }) => !path.isCatchAll)
      .map(({ path, feature: { description } }) => (description === undefined ? path.text : `${path.text} (${description})`));
    return {
      name: "navigate",
      description: `Open another page of this app, which can offer other tools. Pages: ${[...new Set(pages)].join(", ")}`,
      input: {
        type: "object",
        properties: { path: { type: "string", description: "The path with its values filled in, such as /tasks/7" } },
        required: ["path"],
      },
      readOnly: false,
      call: async input => {
        const url = URL.parse(String((input as { path?: unknown } | null)?.path), location.href);
        if (url === null || url.origin !== location.origin || !this.#has(url.pathname)) {
          return { ok: false, json: JSON.stringify({ status: "refused", reason: "There is no such page" }) };
        }
        await navigation.navigate(url.href).finished;
        return { ok: true, json: JSON.stringify({ status: "done", path: url.pathname + url.search }) };
      },
    };
  }
}

function find({ routes }: Place, pathname: string): AnyFeature | undefined {
  return routes.find(({ path }) => path.match(pathname) !== null)?.feature;
}
