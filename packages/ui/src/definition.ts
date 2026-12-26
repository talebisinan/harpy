/** Types of the props that tell apart several parts of the same kind, such as the tabs in a list. */
export interface ItemPropTypes {
  value: string;
  index: number;
  id: string;
  label: string;
  placeholder: string;
  disabled: boolean;
  invalid: boolean;
  checked: boolean;
  copied: boolean;
  current: boolean;
  page: number;
  view: "day" | "month" | "year";
  orientation: "horizontal" | "vertical";
  channel: "hex" | "css" | "hue" | "saturation" | "brightness" | "lightness" | "red" | "green" | "blue" | "alpha";
  closeOnSelect: boolean;
}

type ItemPropName = keyof ItemPropTypes;
/** What a single part can report, besides the component as a whole. */
export interface ItemEventTypes {
  onSelect: (details: { value: string }) => void;
  onCheckedChange: (details: { checked: boolean }) => void;
}

/** A trailing question mark makes the prop optional. */
export type ItemProp = ItemPropName | `${ItemPropName}?`;

export interface PartDefinition {
  /** The element it is unless `as` says otherwise. */
  readonly tag: string;
  readonly item: readonly ItemProp[];
  /** A part that is always inside this one, such as the real input in a checkbox. */
  readonly includes?: string;
  readonly events?: readonly (keyof ItemEventTypes)[];
}

/**
 * Everything about a component that is plain data. Features use it to describe
 * the parts and the page uses it to bring them to life, so it must not import
 * anything that needs a browser.
 */
export interface Definition<Props = any> {
  readonly scope: string;
  readonly summary: string;
  readonly parts: Readonly<Record<string, PartDefinition>>;
  /** Parts that the page adds by itself, with their elements. They can be styled but not rendered. */
  readonly generated?: Readonly<Record<string, string>>;
  /** What the person can change, with the prop that hears about it. */
  readonly state: { readonly [Name in keyof Props]?: keyof Props };
  /** Settings that only the feature changes. */
  readonly options: readonly (keyof Props)[];
  /** Further things to listen to. */
  readonly events: readonly (keyof Props)[];
  /** Parts shown above everything else on the page while the component is open. */
  readonly topLayer?: readonly string[];
  readonly props?: Props;
}

/** `Props` gives the options their types. It is a second call because TypeScript cannot infer only some type arguments. */
export function define<Props>() {
  return <const D extends Definition<Props>>(definition: D): D & { readonly props?: Props } => definition;
}

type PartExtras = Pick<PartDefinition, "includes" | "events">;

export function part(tag: keyof HTMLElementTagNameMap): { readonly tag: string; readonly item: readonly [] };
export function part<const Item extends readonly ItemProp[]>(
  tag: keyof HTMLElementTagNameMap, item: Item,
): { readonly tag: string; readonly item: Item };
export function part<const Item extends readonly ItemProp[], const More extends PartExtras>(
  tag: keyof HTMLElementTagNameMap, item: Item, more: More,
): { readonly tag: string; readonly item: Item } & More;
export function part(tag: string, item: readonly ItemProp[] = [], more: PartExtras = {}): PartDefinition {
  return { tag, item, ...more };
}

export const kebabCase = (name: string): string => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
export const capitalize = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

/** The custom element around a component. It has no box of its own. */
export const hostTag = ({ scope }: Definition): string => `harpy-${scope}`;
/** Holds the item props of a part. One per component, because an element can be a part of several. */
export const itemAttribute = ({ scope }: Definition): string => `data-${scope}-item`;
/** Lists every role an element has, such as "tooltip.trigger dialog.trigger". */
export const PARTS_ATTRIBUTE = "data-parts";
export const partToken = ({ scope }: Definition, name: string): string => `${scope}.${kebabCase(name)}`;
export const stateEvent = (state: string): string => `${state.toLowerCase()}change`;
/** The DOM event behind a prop such as `onSelect`. */
export const eventType = (prop: string): string => prop.slice(2).toLowerCase();
