import { computed, createState, currentErrorHandler, Memory, remember, reportHandledError, untracked, type Live } from "@harpy/reactive";
import { read, type Child, type GuardedNode, type VirtualListNode, type ListNode, type MaybeLive } from "./nodes.ts";
import type { PartialList } from "./row-source.ts";

export interface ForProps<T> {
  each: MaybeLive<readonly T[]>;
  /** Identifies an item. Rows with the same key keep their DOM nodes. */
  key: (item: T) => unknown;
  /** Called once per key. `item` is live because a new value can arrive for the same key. */
  children: (item: Live<T>, index: Live<number>) => Child;
}

export function For<T>({ each, key, children }: ForProps<T>): ListNode {
  return { kind: "list", items: () => read(each), keyOf: key, renderRow: children };
}

export interface VirtualListProps<T> {
  /** An array, or the state of a feature that loads its items page by page. */
  each: MaybeLive<readonly T[] | PartialList<T>>;
  /** Called once per position. `item` is live because new data goes into the rows that are there. */
  children: (item: Live<T>, index: Live<number>) => Child;
}

/** Shows a lot of data and replaces all of it at once, starting with what is on screen. */
export function VirtualList<T>({ each, children }: VirtualListProps<T>): VirtualListNode {
  return { kind: "virtualList", items: () => read(each), renderRow: children };
}

export interface ShowProps {
  when: MaybeLive<unknown>;
  fallback?: Child;
  /** Hidden content comes back as it was, with its states, scroll positions and typed text. */
  keepAlive?: boolean;
  children?: Child;
}

export function Show({ when, fallback, keepAlive = false, children }: ShowProps): Child {
  const visible = computed(() => Boolean(read(when)));
  const content: Child = keepAlive ? { kind: "kept", memory: remember("memory", () => new Memory()), content: children } : children;
  return () => (visible() ? content : fallback);
}

export interface ErrorBoundaryProps {
  /** Shown instead of the children after one of them has failed. `retry` creates them anew. */
  fallback: Child | ((error: Error, retry: () => void) => Child);
  children?: Child;
}

/** Keeps an error inside: the rest of the screen goes on. The error is still reported. */
export function ErrorBoundary({ fallback, children }: ErrorBoundaryProps): Child {
  const failure = createState<Error | null>(null);
  const onCaught = currentErrorHandler()?.onCaught;
  const catchError = (error: unknown) => {
    reportHandledError(error);
    onCaught?.(error);
    // More parts can fail before the fallback takes their place, usually because of the first one.
    if (untracked(failure) === null) failure.set(asError(error));
  };
  const content: GuardedNode = { kind: "guarded", content: children, onError: Object.assign(catchError, { onCaught }) };
  const retry = () => failure.set(null);
  return () => {
    const error = failure();
    if (error === null) return content;
    return typeof fallback === "function" ? { kind: "component", component: () => fallback(error, retry), props: {} } : fallback;
  };
}

function asError(thrown: unknown): Error {
  return thrown instanceof Error ? thrown : new Error(String(thrown), { cause: thrown });
}
