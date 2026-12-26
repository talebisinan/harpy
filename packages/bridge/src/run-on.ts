import type { FeatureDefinition, Messages, Place } from "./feature.ts";
import { markBackground, type BackgroundFunction } from "./functions.ts";

type ChoosePlace = <M extends Messages, S>(feature: FeatureDefinition<M, S>) => FeatureDefinition<M, S>;

/** Features run in the background anyway. A function runs there on its own and returns a promise. */
interface ChooseBackground extends ChoosePlace {
  <F extends (...args: any[]) => unknown>(run: F): BackgroundFunction<F>;
}

const choose = (place: Place): ChoosePlace => ({ kind, name, path, description, create }) =>
  ({ kind, name, place, path, description, ...(create && { create }) });

const chooseBackground = ((what: FeatureDefinition | ((...args: any[]) => unknown)) =>
  typeof what === "function" ? markBackground(what) : choose("background")(what)) as ChooseBackground;

/** Only needed when the place matters. Without it, a feature runs in the background of the page. */
export const runOn = {
  /** Off the page. Features are there without saying so. For a single heavy function that a feature on the page calls. */
  background: chooseBackground,
  /** In step with the page, for dragging, animation and code that needs the DOM. */
  page: choose("page"),
  /** On the server, next to its database. Everyone shares its state. */
  server: choose("server"),
  /** On the server like `server`, and in every browser too, so that changes show without waiting for the network. */
  both: choose("both"),
};
