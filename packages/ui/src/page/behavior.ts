import type { Machine } from "@zag-js/core";
import type { Definition } from "../definition.ts";

export type Props = Record<string, unknown>;
export type ItemProps = Readonly<Record<string, unknown>>;

/** What a machine offers: the current state, functions that change it, and `get…Props` for each part. */
export type Api = Record<string, any>;

/** A component as a behavior sees it while it works out the props of one part. */
export interface PartContext {
  readonly api: Api;
  /** The item props of the part, or of the nearest part around it that has some. */
  readonly item: ItemProps;
  readonly element: HTMLElement;
  readonly host: BehaviorHost;
}

export interface BehaviorHost {
  readonly element: HTMLElement;
  readonly machine: { readonly service: any };
  readonly api: Api;
  /** The parts with this name, in document order. */
  partsNamed(name: string): readonly HTMLElement[];
  itemOf(part: HTMLElement): ItemProps;
  /** The component of the same kind that this one is nested in. */
  readonly parent: BehaviorHost | null;
}

/** How a value looks to the feature, which only knows plain data, if the machine uses something else, such as an object for a date. */
export interface Conversion {
  readonly toMachine?: (plain: any) => unknown;
  readonly toPlain: (value: any) => unknown;
}

/** An element that the page adds to a part, such as a day in a calendar. */
export interface Generated {
  readonly tag: string;
  /** Includes `data-part`, so that it can be styled like any other part. */
  readonly props: Props;
  readonly text?: string;
  readonly children?: readonly Generated[];
}

/** How a component acts. Most only need a machine; the rest says where its names differ from ours. */
export interface Behavior {
  readonly definition: Definition;
  readonly machine: Machine<any>;
  readonly connect: (service: any, normalize: any) => Api;
  /** Called before each refresh. Returns settings that depend on the elements, such as the options of a select. */
  readonly inspect?: (host: BehaviorHost, options: ItemProps) => Props;
  /** Translates options into settings of the machine. Called when an option changes. */
  readonly settings?: (options: ItemProps) => Props;
  /** By the name of the state or of the detail of an event. */
  readonly conversions?: Readonly<Record<string, Conversion>>;
  readonly setters?: Readonly<Record<string, string>>;
  readonly parts?: Readonly<Record<string, (context: PartContext) => Props>>;
  /** Parts whose text is up to the component, such as the chosen option of a select. */
  readonly text?: Readonly<Record<string, (context: PartContext) => string>>;
  /** What the page puts into a part. `null` leaves it as it is, for instance while nobody can see it. */
  readonly fill?: Readonly<Record<string, (context: PartContext) => readonly Generated[] | null>>;
  readonly connected?: (host: BehaviorHost) => void;
}
