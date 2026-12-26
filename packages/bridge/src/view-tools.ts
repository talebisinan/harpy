import { computed, type Live } from "@harpy/reactive";
import type { FeatureParts, Messages, Navigate, RenderTools, SendWithin } from "./feature.ts";
import { Path, type Params } from "./path.ts";

type ReadState = (query?: object) => unknown;

export interface ViewSurroundings {
  readonly state: ReadState;
  /** The states of the features that this one follows, by the names it gave them. */
  readonly followed?: Readonly<Record<string, ReadState>> | undefined;
  /** The address of the page, as text. */
  readonly address: Live<string>;
  readonly send: SendWithin<Messages>;
  readonly navigate: Navigate;
}

/** What `render` gets. Call it where the view runs, so that everything ends with the view. */
export function viewToolsFor(
  { path }: FeatureParts<any, Messages>,
  { state, followed, address, send, navigate }: ViewSurroundings,
): RenderTools<unknown, Messages, any> {
  const url = computed(() => new URL(address()));
  return { ...followed, state, send, navigate, url, params: path === undefined ? () => ({}) : paramsIn(new Path(path), url) };
}

function paramsIn(path: Path, url: Live<URL>): Live<Params> {
  const pathname = computed(() => url().pathname);
  let last: Params = {};
  // A view that is about to go keeps its values.
  return computed(() => (last = path.match(pathname()) ?? last));
}
