/** Finds the rows of a list that is not in memory as a whole. */
export const ROWS = Symbol("rows");

/** Something `<VirtualList>` can show without having all of it. */
export interface PartialList<T> {
  /** How many items there are in all. Live. */
  readonly length: number;
  readonly [ROWS]: RowSource<T>;
}

export interface RowSource<T> {
  /** The same object for as long as it is the same list. */
  readonly list: object;
  /** Says that rows will show as soon as the length is there, so that the first ones can be loaded along with it. */
  prepare(): void;
  /**
   * Calls `onRows` with the items from `start` on, at once if they are there, and again whenever they change.
   * With `isUrgent`, the view would be incomplete without them. Returns a function that ends it.
   */
  watch(start: number, count: number, onRows: (rows: readonly T[]) => void, isUrgent: boolean): () => void;
}

/** What a list can show. */
export type ListValues = readonly unknown[] | PartialList<unknown>;
/** Where its rows come from. */
export type Rows = readonly unknown[] | RowSource<unknown>;

export function rowsOf(values: ListValues): Rows {
  return ROWS in values ? values[ROWS] : values;
}

export function isSource(rows: Rows): rows is RowSource<unknown> {
  return "watch" in rows;
}
