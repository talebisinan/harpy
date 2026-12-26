import { Scope, StateNode, type Owned } from "@harpy/reactive";
import { firstNode, type Region, type Span } from "./spans.ts";
import { longestIncreasingPositions } from "./sequence.ts";
import type { NodeId } from "@harpy/protocol";

/** One item on screen. It lives as long as its key stays in the list. */
export class Row implements Region {
  readonly key: unknown;
  readonly scope = new Scope(null);
  spans: readonly Span[] = [];
  readonly #item: StateNode<unknown>;
  #position: number;
  /** Few rows ask for their position, so the state behind it is created on demand. */
  #index: StateNode<number> | null = null;

  constructor(key: unknown, value: unknown, position: number) {
    this.key = key;
    this.#item = new StateNode(value);
    this.#position = position;
  }

  readItem(): unknown {
    return this.#item.read();
  }

  readIndex(): number {
    return (this.#index ??= new StateNode(this.#position)).read();
  }

  holds(value: unknown): boolean {
    return Object.is(this.#item.peek(), value);
  }

  update(value: unknown, position: number): void {
    if (!this.holds(value)) this.#item.write(value);
    this.#position = position;
    this.#index?.write(position);
  }
}

/** Stands for the origin of a row that did not exist before. */
const NEW = -1;

/** Does the visible part of the changes that a list decides on. */
export interface RowRenderer {
  create(row: Row, before: NodeId): void;
  move(row: Row, before: NodeId): void;
  /** `areAll` says that the list is empty afterwards. */
  remove(rows: readonly Row[], areAll: boolean): void;
}

/** Keeps rows in step with an array, reusing the row of every key that stays. */
export class KeyedList implements Region, Owned {
  nextOwned: Owned | null = null;
  readonly #keyOf: (value: any) => unknown;
  readonly #renderer: RowRenderer;
  /** What the last row goes before. */
  readonly #end: NodeId;
  /** The node at the end, when it belongs to this list. */
  readonly #ownEnd: readonly Span[];
  #rows: readonly Row[] = [];

  constructor(keyOf: (value: any) => unknown, renderer: RowRenderer, end: NodeId, ownsEnd: boolean) {
    this.#keyOf = keyOf;
    this.#renderer = renderer;
    this.#end = end;
    this.#ownEnd = ownsEnd ? [end] : [];
  }

  get spans(): readonly Span[] {
    return [...this.#rows, ...this.#ownEnd];
  }

  dispose(): void {
    for (const row of this.#rows) row.scope.dispose();
  }

  update(values: readonly unknown[]): void {
    const old = this.#rows;
    const rows = new Array<Row>(values.length);

    // Most changes leave both ends of the list as they are.
    let start = 0;
    let oldEnd = old.length;
    let end = values.length;
    while (start < oldEnd && start < end && this.#fits(old[start]!, values[start])) {
      rows[start] = old[start]!;
      start++;
    }
    while (oldEnd > start && end > start && this.#fits(old[oldEnd - 1]!, values[end - 1])) rows[--end] = old[--oldEnd]!;

    if (start < oldEnd || start < end) this.#replaceMiddle(values, rows, start, end, oldEnd);
    for (let i = 0; i < rows.length; i++) rows[i]!.update(values[i], i);
    this.#rows = rows;
  }

  /** Whether `row` is the row for `value`. Usually the value is the very same, and its key need not be computed. */
  #fits(row: Row, value: unknown): boolean {
    return row.holds(value) || row.key === this.#keyOf(value);
  }

  /** Puts rows for the values from `start` to `end` in place of the old rows from `start` to `oldEnd`. */
  #replaceMiddle(values: readonly unknown[], rows: Row[], start: number, end: number, oldEnd: number): void {
    const old = this.#rows;
    const length = end - start;
    /** Where each row comes from. */
    const origins = new Array<number>(length).fill(NEW);

    // When two rows swap places, all others still are where they were.
    let settled = 0;
    for (let i = start; oldEnd === end && i < end; i++) {
      if (!this.#fits(old[i]!, values[i])) continue;
      origins[i - start] = i;
      settled++;
    }
    const left = new Map<unknown, number>();
    for (let i = start; i < oldEnd; i++) if (origins[i - start] !== i) left.set(old[i]!.key, i);

    let created = 0;
    for (let i = start; i < end; i++) {
      if (origins[i - start] === NEW) {
        const key = this.#keyOf(values[i]);
        origins[i - start] = left.get(key) ?? NEW;
        // Taken out, so that a second item with this key looks new and is caught below.
        if (!left.delete(key)) created++;
      }
      if (origins[i - start] !== NEW) rows[i] = old[origins[i - start]!]!;
    }
    if (created > 0) this.#assertUnique(values);

    const removed = Array.from(left.values(), i => old[i]!);
    if (removed.length > 0) this.#renderer.remove(removed, removed.length === old.length);

    // With most rows settled, moving the others is close enough to the fewest moves possible.
    const longest = settled * 2 > length || created === length ? null : longestIncreasingPositions(origins);
    const stays = (i: number): boolean =>
      i >= end || (longest === null ? origins[i - start] === i : longest.has(i - start));

    let anchor = start - 1;
    let before = this.#end;
    for (let i = start; i < end; i++) {
      if (stays(i)) continue;
      if (anchor < i) {
        anchor = i + 1;
        while (anchor < rows.length && !(stays(anchor) && firstNode(rows[anchor]!.spans) !== undefined)) anchor++;
        before = anchor < rows.length ? firstNode(rows[anchor]!.spans)! : this.#end;
      }
      if (origins[i - start] !== NEW) this.#renderer.move(rows[i]!, before);
      else this.#renderer.create((rows[i] = new Row(this.#keyOf(values[i]), values[i], i)), before);
    }
  }

  #assertUnique(values: readonly unknown[]): void {
    if (new Set(values.map(value => this.#keyOf(value))).size !== values.length) {
      throw new Error("Every item in a For needs a unique key");
    }
  }
}
