import type { EventSnapshot } from "@harpy/protocol";
import type { ErrorHandler, Live, Memory } from "@harpy/reactive";
import type { ListValues } from "./row-source.ts";

export type MaybeLive<T> = T | Live<T>;

export interface ElementNode {
  readonly kind: "element";
  readonly tag: string;
  readonly props: Readonly<Record<string, unknown>>;
  /** Whether `children` lists children written one by one, and is not one child that happens to be an array. */
  readonly manyChildren: boolean;
}

/** An element whose fixed parts a build wrote only once. */
export interface PreparedNode {
  readonly kind: "prepared";
  /** The fixed parts. Where a child or prop differs between copies, it is the number of its value. */
  readonly form: ElementNode;
  readonly values: readonly unknown[];
}

export interface ComponentNode {
  readonly kind: "component";
  readonly component: Component<any>;
  readonly props: object;
}

export interface ListNode {
  readonly kind: "list";
  readonly items: Live<readonly unknown[]>;
  readonly keyOf: (item: any) => unknown;
  readonly renderRow: (item: Live<any>, index: Live<number>) => Child;
}

/** A list whose rows belong to positions instead of items. */
export interface VirtualListNode {
  readonly kind: "virtualList";
  readonly items: Live<ListValues>;
  readonly renderRow: (item: Live<any>, index: Live<number>) => Child;
}

/** Content that comes back as it was after it was hidden. */
export interface KeptNode {
  readonly kind: "kept";
  readonly memory: Memory;
  readonly content: Child;
}

/** Content whose errors go to a handler instead of whoever renders it. */
export interface GuardedNode {
  readonly kind: "guarded";
  readonly onError: ErrorHandler;
  readonly content: Child;
}

/** A description of UI. Nothing is created until a renderer mounts it. */
export type JsxNode = ElementNode | PreparedNode | ComponentNode | ListNode | VirtualListNode | KeptNode | GuardedNode;

/** Anything that can appear between tags. A function makes that spot live. */
export type Child =
  | JsxNode
  | string
  | number
  | bigint
  | boolean
  | null
  | undefined
  | readonly Child[]
  | (() => Child);

/** Runs once per mount. Later changes flow through the live values it uses. */
export type Component<P extends object = {}> = (props: P) => Child;

/** Written as a method so that a handler may ask for the more specific event of its element. */
export type EventHandler = { handle(event: EventSnapshot): void }["handle"];

export function read<T>(source: MaybeLive<T>): T {
  return typeof source === "function" ? (source as Live<T>)() : source;
}
