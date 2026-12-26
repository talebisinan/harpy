import { ROWS, type PartialList, type RowSource } from "@harpy/jsx";
import { effect, Scope, untracked } from "@harpy/reactive";
import { LoadQueue } from "./load-queue.ts";
import { LoadedValues, type LoadingOptions, type OnWait } from "./loaded-values.ts";
import { check, Refused, type Schema } from "./messages.ts";
import { Refresher, type RefresherOptions } from "./refresher.ts";
import type { Entity, Page, PagedRepository } from "./repository.ts";
import { Sequence } from "./sequence.ts";

/** Two groups of rows in a `<VirtualList>`. */
const ITEMS_PER_PAGE = 100;
/** How many searches are remembered, for somebody who goes back and forth. */
const MOST_QUERIES = 20;
const DEFAULT_FOR_AGENTS = 50;
const MOST_FOR_AGENTS = 100;

/** A long list, of which only the parts that are shown are in memory. All of it is live. */
export interface Pages<T extends Entity> extends PartialList<T> {
  /** How many items there are in all. */
  readonly length: number;
  /** The items from `start` up to `end`, not included. They are loaded if they are not there. */
  slice(start: number, end: number): readonly T[];
  /** The item with this id, or undefined if there is none. */
  get(id: T["id"]): T | undefined;
}

type AnyQuery = Readonly<Record<string, unknown>>;

/** The items of a repository that loads them page by page. Everybody who looks at the same page shares it. */
export class PagedItems<T extends Entity = Entity> {
  /** Changes are saved one after the other, whichever feature they came from. */
  readonly saving = new Sequence();
  readonly #repository: PagedRepository<T, any>;
  readonly #queries = new Map<string, QueriedItems<T>>();
  readonly #single: LoadedValues<T["id"], T | undefined>;
  readonly #refresher: Refresher;
  readonly #changes = { count: 0 };
  readonly #options: RefresherOptions;

  constructor(repository: PagedRepository<T, any>, report: (error: unknown) => void) {
    this.#repository = repository;
    this.#options = { queue: new LoadQueue(), changes: this.#changes, report };
    const onOutdated = () => void this.#refresher.refresh();
    this.#single = new LoadedValues(async id => (await repository.get(id)) ?? undefined, { ...this.#options, onOutdated });
    this.#refresher = new Refresher(() => this.#single.outdated, this.#options);
  }

  /** Loads everything again that somebody looks at, because it may have changed. */
  refresh(): void {
    this.#changes.count++;
    void this.#refresher.refresh();
    for (const [key, items] of this.#queries) {
      if (items.isEmpty) this.#queries.delete(key);
      else items.refresh();
    }
  }

  /** The items that fit `query`. `onWait` hears what has to arrive before a view is complete. */
  show(query: AnyQuery = {}, onWait?: OnWait): Pages<T> {
    const find = () => this.#find(query);
    const single = this.#single;
    return {
      get length() {
        return find().readLength(onWait);
      },
      get [ROWS]() {
        const items = find();
        return {
          list: items,
          prepare: () => items.prepareStart(onWait),
          watch: (start, count, onRows, isUrgent) => items.watch(start, count, onRows, isUrgent ? onWait : undefined),
        } satisfies RowSource<T>;
      },
      slice: (start, end) => find().slice(start, end, onWait),
      get: id => single.read(id, onWait),
    };
  }

  /** What an agent asked for, as plain data. */
  async read(input: unknown, schema: Schema<object> | undefined): Promise<{ total: number; offset: number; items: readonly T[] }> {
    const { offset = 0, limit = DEFAULT_FOR_AGENTS, ...rest } = (input ?? {}) as AnyQuery;
    requireWhole("offset", offset, 0, Number.MAX_SAFE_INTEGER);
    requireWhole("limit", limit, 1, MOST_FOR_AGENTS);
    if (schema === undefined && Object.keys(rest).length > 0) throw new Refused(`Only offset and limit are possible, not ${Object.keys(rest).join(", ")}`);
    const query = schema === undefined ? {} : check(schema, rest);
    const [total, items] = await Promise.all([this.#count(query), this.#load(query, { offset, limit })]);
    return { total, offset, items };
  }

  #find(query: AnyQuery): QueriedItems<T> {
    const key = JSON.stringify(query);
    let items = this.#queries.get(key);
    if (items === undefined) {
      items = new QueriedItems(() => this.#count(query), page => this.#load(query, page), this.#options);
      this.#queries.set(key, items);
      this.#forgetUnused();
    }
    return items;
  }

  /** Somebody who types a search leaves many behind. */
  #forgetUnused(): void {
    let extra = this.#queries.size - MOST_QUERIES;
    for (const [key, items] of this.#queries) {
      if (extra <= 0) return;
      if (items.isUsed) continue;
      this.#queries.delete(key);
      extra--;
    }
  }

  async #load(query: object, page: Page): Promise<readonly T[]> {
    const items = await this.#repository.load({ ...query, ...page });
    // Results of a database can be more than plain arrays.
    return Array.from(items).slice(0, page.limit);
  }

  async #count(query: object): Promise<number> {
    // PostgreSQL counts in 64 bits, which arrive as text.
    const count = Number(await this.#repository.count(query));
    if (!Number.isSafeInteger(count) || count < 0) throw new Error("`count` of a repository has to return a whole number");
    return count;
  }
}

/** The items that fit one query. */
class QueriedItems<T> {
  readonly #length: LoadedValues<"length", number>;
  readonly #pages: LoadedValues<number, readonly T[]>;
  readonly #refresher: Refresher;

  constructor(count: () => Promise<number>, load: (page: Page) => Promise<readonly T[]>, options: RefresherOptions) {
    const loading: LoadingOptions = { ...options, onOutdated: () => this.refresh() };
    this.#length = new LoadedValues(count, loading);
    this.#pages = new LoadedValues(page => load({ offset: page * ITEMS_PER_PAGE, limit: ITEMS_PER_PAGE }), loading);
    this.#refresher = new Refresher(() => [...this.#length.outdated, ...this.#pages.outdated], options);
  }

  get isUsed(): boolean {
    return this.#length.isUsed || this.#pages.isUsed;
  }

  get isEmpty(): boolean {
    return this.#length.isEmpty && this.#pages.isEmpty;
  }

  refresh(): void {
    void this.#refresher.refresh();
  }

  readLength(onWait: OnWait | undefined): number {
    return this.#length.read("length", onWait) ?? 0;
  }

  /** Loads the first items along with the length, so that they show together. */
  prepareStart(onWait: OnWait | undefined): void {
    if (!this.#length.has("length")) this.#pages.prepare(0, onWait);
  }

  slice(start: number, end: number, onWait: OnWait | undefined): readonly T[] {
    const from = Math.max(start, 0);
    if (!this.#length.has("length")) this.#pages.prepare(Math.floor(from / ITEMS_PER_PAGE), onWait);
    return this.#read(from, Math.min(end, this.readLength(onWait)), onWait) ?? [];
  }

  watch(start: number, count: number, onRows: (rows: readonly T[]) => void, onWait: OnWait | undefined): () => void {
    const scope = new Scope(null);
    scope.run(() =>
      effect(() => {
        const rows = this.#read(start, start + count, onWait);
        if (rows !== null) untracked(() => onRows(rows));
      }));
    return () => scope.dispose();
  }

  /** Null while some of them are on their way. */
  #read(start: number, end: number, onWait: OnWait | undefined): readonly T[] | null {
    if (end <= start) return [];
    const first = Math.floor(start / ITEMS_PER_PAGE);
    const last = Math.floor((end - 1) / ITEMS_PER_PAGE);
    // All of them are asked for before anything is decided, so that they load side by side.
    const pages = Array.from({ length: last - first + 1 }, (_, i) => this.#pages.read(first + i, onWait));
    if (pages.includes(undefined)) return null;
    return pages.flatMap(page => page!).slice(start - first * ITEMS_PER_PAGE, end - first * ITEMS_PER_PAGE);
  }
}

function requireWhole(name: string, value: unknown, least: number, most: number): asserts value is number {
  if (!Number.isSafeInteger(value) || (value as number) < least || (value as number) > most) {
    throw new Refused(`"${name}" has to be a whole number from ${least} to ${most}`);
  }
}

/** Describes to agents what they can ask for. Throws if the schema cannot be described. */
export function describeReading(schema: Schema<object> | undefined): Readonly<Record<string, unknown>> {
  const jsonSchema = schema?.["~standard"].jsonSchema;
  if (schema !== undefined && jsonSchema === undefined) throw new Error("the schema of `read` has no JSON Schema form");
  const { properties = {}, ...rest } = jsonSchema?.input({ target: "draft-2020-12" }) ?? {};
  return {
    type: "object",
    ...rest,
    properties: {
      ...(properties as object),
      offset: { type: "integer", minimum: 0, default: 0, description: "How many items to skip" },
      limit: { type: "integer", minimum: 1, maximum: MOST_FOR_AGENTS, default: DEFAULT_FOR_AGENTS, description: "How many items to return" },
    },
  };
}
