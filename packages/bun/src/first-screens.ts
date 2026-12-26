import { drawFirstScreen, Path, sortRoutes, type FeatureStore, type FirstScreen, type User } from "@harpy/bridge/host";
import { readPatches } from "@harpy/protocol";
import type { ExportedFeature } from "./feature-files.ts";
import { HtmlDrawing } from "./html-drawing.ts";

const FEATURE = "data-harpy-feature";
const ROUTES = "data-harpy-routes";
/** A page without content is better than none, if a state takes too long to load. */
const LONGEST_WAIT_MS = 1_000;

export interface PageRequest {
  readonly url: URL;
  readonly user: User | null;
}

/** The pages of an app, and what the server can draw of them. */
export class Pages {
  readonly #features: ReadonlyMap<string, ExportedFeature>;
  readonly #paths: readonly Path[];
  readonly #store: FeatureStore;
  readonly #onError: (error: unknown) => void;

  /** `features` are all of the app, wherever they run. `store` has those of the server. */
  constructor(features: readonly ExportedFeature[], store: FeatureStore, onError: (error: unknown) => void) {
    this.#features = new Map(features.map(feature => [feature.name, feature]));
    this.#paths = features.flatMap(({ path }) => (path === undefined ? [] : [new Path(path)]));
    this.#store = store;
    this.#onError = onError;
  }

  /** The status to answer with, or null if the app shows nothing there. */
  statusOf(pathname: string): 200 | 404 | null {
    const matching = this.#paths.filter(path => path.match(pathname) !== null);
    if (pathname === "/" || matching.some(path => !path.isCatchAll)) return 200;
    return matching.length > 0 ? 404 : null;
  }

  /** Draws the server features that belong to the page, such as in `<div data-harpy-feature="orders">`. */
  async fill(html: string, { url, user }: PageRequest): Promise<string> {
    if (!html.includes(FEATURE) && !html.includes(ROUTES)) return html;
    const named = namesIn(html);
    const routed = html.includes(ROUTES) ? this.#findRouted(named, url.pathname) : undefined;
    const shown = [...named].filter(name => this.#isOn(name, url.pathname)).concat(routed ?? []);
    const screens = new Map(await Promise.all(shown.map(async name => [name, await this.#draw(name, user, url.href)] as const)));
    const title = Array.from(screens.values(), screen => screen?.title ?? null).findLast(title => title !== null);

    const fill = (element: HTMLRewriterTypes.Element, name: string | undefined): void => {
      // What the element has at first, such as "Loading", is for a feature that is on its way.
      if (name === undefined || !screens.has(name)) return void element.setInnerContent("");
      const content = screens.get(name)?.html ?? null;
      if (content === null) return;
      element.setInnerContent(content, { html: true });
      element.setAttribute("data-harpy-first-screen", "");
    };
    const rewriter = new HTMLRewriter()
      .on(`[${FEATURE}]`, { element: element => fill(element, element.getAttribute(FEATURE)!) })
      .on(`[${ROUTES}]`, { element: element => fill(element, routed) });
    if (title !== undefined) {
      rewriter.on("head > title", {
        element(element) {
          element.setAttribute("data-harpy-title", titleIn(html));
          element.setInnerContent(title);
        },
      });
    }
    return rewriter.transform(new Response(html)).text();
  }

  #isOn(name: string, pathname: string): boolean {
    const path = this.#features.get(name)?.path;
    return path === undefined || new Path(path).match(pathname) !== null;
  }

  /** The feature to show in the place for all features with a route that have no element of their own. */
  #findRouted(named: ReadonlySet<string>, pathname: string): string | undefined {
    try {
      const others = [...this.#features.values()].filter(({ name, path }) => path !== undefined && !named.has(name));
      return sortRoutes(others).find(({ path }) => path.match(pathname) !== null)?.feature.name;
    } catch (error) {
      this.#onError(error);
      return undefined;
    }
  }

  async #draw(name: string, user: User | null, address: string): Promise<{ html: string | null; title: string | null } | null> {
    try {
      const screen: FirstScreen | null | void =
        await Promise.race([drawFirstScreen(this.#store, name, user, address), Bun.sleep(LONGEST_WAIT_MS)]);
      return screen ? { html: screen.batch === null ? null : write(screen.batch), title: screen.title } : null;
    } catch (error) {
      // The page still works, and shows the feature a little later.
      this.#onError(error);
      return null;
    }
  }
}

function write(batch: NonNullable<FirstScreen["batch"]>): string {
  const drawing = new HtmlDrawing();
  readPatches(batch, drawing);
  return drawing.toString();
}

function namesIn(html: string): ReadonlySet<string> {
  const names = new Set<string>();
  new HTMLRewriter().on(`[${FEATURE}]`, { element: element => void names.add(element.getAttribute(FEATURE)!) }).transform(html);
  return names;
}

/** The title that the page has by itself. */
function titleIn(html: string): string {
  let title = "";
  new HTMLRewriter().on("head > title", { text: ({ text }) => void (title += text) }).transform(html);
  return title.trim();
}
