import type { Child, Component, MaybeLive } from "@harpy/jsx";
import { jsx } from "@harpy/jsx/jsx-runtime";
import type { ElementProps } from "./component.ts";

/**
 * What a prop accepts: one of the listed words, any other word as well if the list ends with "…",
 * true or false, or a number that the style reads as the variable `--value`.
 */
export type OptionDefinition = readonly string[] | "boolean" | "number";

/** A plain element with a look. It needs no code on the page. */
export interface ElementDefinition {
  /** Selected as `[data-ui="name"]`. */
  readonly name: string;
  readonly tag: string;
  readonly summary: string;
  /** Each becomes a data attribute of the same name. Without it, the element has its usual look. */
  readonly options: Readonly<Record<string, OptionDefinition>>;
  /** Attributes it has unless they are given. */
  readonly defaults?: Readonly<Record<string, string>>;
}

export const ANY_OTHER = "…";

type ValueOf<Option extends OptionDefinition> =
  Option extends "boolean" ? boolean
  : Option extends "number" ? number
  : Option extends readonly string[]
    ? typeof ANY_OTHER extends Option[number] ? Exclude<Option[number], typeof ANY_OTHER> | (string & {}) : Option[number]
  : never;
type OwnProps<D extends ElementDefinition> = {
  [Name in keyof D["options"]]?: MaybeLive<ValueOf<D["options"][Name]> | undefined>;
};
export type ElementOf<D extends ElementDefinition> = Component<Omit<ElementProps, keyof OwnProps<D>> & OwnProps<D>>;

export const defineElement = <const D extends ElementDefinition>(definition: D): D => definition;

/** Turns a definition into a JSX component. */
export function createElement<const D extends ElementDefinition>({ name, tag, options, defaults = {} }: D): ElementOf<D> {
  return (({ as = tag, children, ...given }: Record<string, unknown>) => {
    const attributes: Record<string, unknown> = {};
    for (const [prop, value] of Object.entries(given)) {
      const option = Object.hasOwn(options, prop) ? options[prop] : undefined;
      if (option === undefined) attributes[prop] = value;
      else if (option !== "number") attributes[`data-${prop}`] = option === "boolean" ? mapLive(value, isOn => (isOn ? "" : undefined)) : value;
    }
    const numbers = Object.keys(options).filter(prop => options[prop] === "number" && given[prop] !== undefined);
    if (numbers.length > 0) {
      const { style } = given;
      attributes["style"] = () => [read(style), ...numbers.map(prop => `--${prop}: ${String(read(given[prop]))}`)].filter(Boolean).join("; ");
    }
    return jsx(as as string | Component<any>, {
      // A link that looks like a button has no use for the type of a button.
      ...(as === tag ? defaults : {}),
      ...attributes,
      "data-ui": name,
      children: children as Child,
    });
  }) as unknown as ElementOf<D>;
}

const read = (value: unknown): unknown => (typeof value === "function" ? (value as () => unknown)() : value);
const mapLive = (value: unknown, map: (value: unknown) => unknown): unknown =>
  typeof value === "function" ? () => map(read(value)) : map(value);
