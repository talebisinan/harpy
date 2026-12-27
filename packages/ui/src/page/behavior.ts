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
  /** What the feature has set, and what comes from a Field or fieldset around it. */
  readonly options: ItemProps;
  /** The parts with this name, in document order. */
  partsNamed(name: string): readonly HTMLElement[];
  itemOf(part: HTMLElement): ItemProps;
  /** The parts with this name that are `element` or inside it, without those of a component of the same kind in there. */
  partsIn(element: HTMLElement, name: string): readonly HTMLElement[];
  /**
   * What `read` finds in the elements, which is kept until they change. So a long list is not read again for every key
   * that is pressed. `read` has to be the same function each time, and may only look at the elements.
   */
  read<Key, Result>(read: (host: BehaviorHost, key: Key) => Result, key: Key): Result;
  /** The component of the same kind that this one is nested in. */
  readonly parent: BehaviorHost | null;
  /** Brings the parts up to date soon, for what the machine does not notice. */
  refresh(): void;
}

/** How a value looks to the feature, which only knows plain data, if the machine uses something else, such as an object for a date. */
export interface Conversion {
  readonly toMachine?: (plain: any, options: ItemProps) => unknown;
  /** `detail` is what else the machine reports at the same time. */
  readonly toPlain: (value: any, options: ItemProps, detail: Props) => unknown;
  /** For a value that the machine holds as the options once wrote it. Called when they change. */
  readonly rewrite?: (value: any, before: ItemProps, now: ItemProps) => unknown;
}

/** For a component whose value belongs to a form or that a Field can describe. */
export interface FormRole {
  /** What a reset brings back: names of values in the machine, with those that depend on others last. */
  readonly values: readonly string[];
  /** Works out a first value that is not simply the one from the start. */
  readonly firstValue?: (name: string, first: any, service: any) => unknown;
  /** The parts that are the control for a screen reader. They get the name, the description and the mistake from a Field. */
  readonly controls: readonly string[];
  /** The same for buttons, which keep their text as a part of the name. */
  readonly buttons?: readonly string[];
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
  /** Called after each refresh. */
  readonly refreshed?: (host: BehaviorHost) => void;
  readonly form?: FormRole;
}
