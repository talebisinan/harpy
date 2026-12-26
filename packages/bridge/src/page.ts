import { DomApplier } from "@harpy/dom";
import { renderInto, type Child } from "@harpy/jsx";
import { applyUpdates } from "@harpy/reactive";
import { FeaturePage, type MountOptions } from "./feature-page.ts";
import type { FeatureDefinition, Send } from "./feature.ts";
import { Recorder } from "./recorder.ts";
import { Router } from "./router.ts";

type AnyFeature = FeatureDefinition<any>;

let page: FeaturePage | undefined;
let router: Router | undefined;

/** `recorder` is there while the app is being debugged. */
function usePage(recorder?: Recorder): FeaturePage {
  if (page !== undefined) return page;
  // A link, the back button or the app's own code changed the address.
  globalThis.navigation?.addEventListener("currententrychange", () => void (router ?? page)!.visit(location.href));
  return (page = new FeaturePage(recorder));
}

/**
 * Shows a feature, or a plain view that runs in the page itself, inside `target`:
 * an element, or a CSS selector for it. Returns a function that removes it.
 */
export function mount(feature: AnyFeature, target: Element | string, options?: MountOptions): () => void;
/** Shows whichever of these features has the `route` that fits the page's address best. */
export function mount(features: readonly AnyFeature[], target: Element | string, options?: MountOptions): () => void;
export function mount(view: () => Child, target: Element | string): () => void;
export function mount(what: AnyFeature | readonly AnyFeature[] | (() => Child), target: Element | string, options: MountOptions = {}): () => void {
  const container = typeof target === "string" ? document.querySelector(target) : target;
  if (container === null) throw new Error(`There is no element "${target}" on this page`);
  if (typeof what === "object") {
    if ("kind" in what && what.path === undefined) {
      const unmount = usePage().mount(what, container, options);
      return () => unmount();
    }
    const features = "kind" in what ? [what] : what;
    usePage().include(features);
    return (router ??= new Router(usePage())).mount(features, container, options);
  }
  const applier = new DomApplier(container, message => view.dispatch(message));
  const view = renderInto(what, applier.direct);
  applyUpdates();
  return () => {
    view.dispose();
    applyUpdates();
  };
}

/**
 * Shows every feature where the page names it, such as in `<div data-harpy-feature="orders">`, and those with
 * a route that it does not name in `<main data-harpy-routes>`. For apps without a `main.ts`.
 */
export function mountNamed(features: readonly FeatureDefinition<any>[]): void {
  const byName = new Map(features.map(feature => [feature.name, feature]));
  const elements = document.querySelectorAll("[data-harpy-feature]");
  const routes = document.querySelector("[data-harpy-routes]");
  if (elements.length === 0 && routes === null) {
    throw new Error("This page shows nothing. Name a feature with `data-harpy-feature`, or add a main.ts");
  }
  const others = new Set(features.filter(({ path }) => path !== undefined));
  for (const element of elements) {
    const name = element.getAttribute("data-harpy-feature")!;
    const feature = byName.get(name);
    if (feature === undefined) throw new Error(`The page names a feature "${name}", which does not exist`);
    mount(feature, element);
    others.delete(feature);
  }
  usePage().include(features);
  if (routes !== null) return void mount([...others], routes);
  for (const { name } of others) {
    throw new Error(`The page has no place for "${name}". Say with \`data-harpy-routes\` where features with a route go`);
  }
}

/** Sends a message from page code to a feature. Inside a feature, use the `send` it is given. */
export const send: Send = (feature, name, ...[payload]) =>
  usePage().send(feature, { name, payload });

/** Records the messages and errors of all features on this page. Has to be called before anything is mounted. For the debugging view. */
export function recordMessages(): Pick<FeaturePage, "watch"> {
  if (page !== undefined) throw new Error("Features are already running, so their first messages would be missing");
  return usePage(new Recorder("page"));
}
