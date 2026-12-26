import type { NamedMessage } from "@harpy/protocol";
import type { KeptState, StateRecord, StateTarget } from "./state-storage.ts";
import type { Prepared } from "./running-feature.ts";
import { PagedItems } from "./paged-items.ts";
import { Sequence } from "./sequence.ts";

export interface Entity {
  readonly id: string | number;
}

/** Stores single items. */
interface ItemStorage<T extends Entity> {
  /** Stores a new item, or an item that changed in place of the old one. Throw `Refused` if a rule of the database is broken. */
  save(item: T): unknown;
  delete(id: T["id"]): unknown;
}

/** Where the items of a feature are stored. It is the only part that knows the database. */
export interface Repository<T extends Entity> extends ItemStorage<T> {
  load(): readonly T[] | Promise<readonly T[]>;
}

/** Which part of a list to load, like `LIMIT` and `OFFSET` in SQL. */
export interface Page {
  readonly offset: number;
  readonly limit: number;
}

/**
 * Where a long list is stored, which is loaded as far as somebody looks at it.
 * `Query` is what a view can ask for, such as `{ search?: string }`. It has to be plain JSON.
 */
export interface PagedRepository<T extends Entity, Query extends object = {}> extends ItemStorage<T> {
  /** One page of the items that fit the query. The order has to be the same every time. */
  load(query: Query & Page): readonly T[] | Promise<readonly T[]>;
  /** How many items fit the query. */
  count(query: Query): number | Promise<number>;
  /** The item with this id. Nothing if there is none. */
  get(id: T["id"]): T | null | undefined | Promise<T | null | undefined>;
}

export type AnyRepository<T extends Entity> = Repository<T> | PagedRepository<T, any>;

export function isPaged<T extends Entity>(repository: AnyRepository<T>): repository is PagedRepository<T, any> {
  return "count" in repository;
}

/** Whose repository it is. */
export interface RepositoryOwner {
  /** What the author gave to the feature: the repository, or the function that makes one for each user. */
  readonly source: object;
  /** Null if everybody shares it. */
  readonly user: string | null;
}

export async function openRepository<T extends Entity>(
  repository: AnyRepository<T>, owner: RepositoryOwner, report: (error: unknown) => void,
): Promise<KeptState> {
  if (isPaged(repository)) {
    const items = shareItems(owner, () => new PagedItems(repository, report));
    return { state: items, follow: () => new RepositoryRecord(repository, messages => findItems(repository, messages), items.saving) };
  }
  const items = await repository.load();
  return { state: items, follow: target => new RepositoryRecord(repository, () => target.state as readonly T[], new Sequence()) };
}

/** Forgotten as soon as no feature has them open. */
const shared = new WeakMap<object, Map<string | null, WeakRef<PagedItems<any>>>>();

/**
 * Finds the loaded items of a repository. Two features with the same one, such as a list
 * and the page of a single item, share them, so that a change in one shows in the other.
 */
function shareItems<T extends Entity>({ source, user }: RepositoryOwner, create: () => PagedItems<T>): PagedItems<T> {
  const byUser = shared.get(source) ?? new Map<string | null, WeakRef<PagedItems<any>>>();
  shared.set(source, byUser);
  const known = byUser.get(user)?.deref();
  if (known !== undefined) return known;
  for (const [user, items] of byUser) if (items.deref() === undefined) byUser.delete(user);
  const items = create();
  byUser.set(user, new WeakRef(items));
  return items;
}

/** The items that messages are about, which is all they need to know of a long list. */
async function findItems<T extends Entity>(repository: PagedRepository<T>, messages: readonly NamedMessage[]): Promise<readonly T[]> {
  const ids = new Map<string, T["id"]>();
  for (const { payload } of messages) {
    const id = (payload as Partial<Entity> | null | undefined)?.id;
    if (typeof id === "string" || typeof id === "number") ids.set(String(id), id);
  }
  const found = await Promise.all(Array.from(ids.values(), id => repository.get(id)));
  return found.filter(item => item !== null && item !== undefined);
}

/** Saves what messages do to the items before anybody sees it, so nothing has to be taken back if that fails. */
class RepositoryRecord<T extends Entity> implements StateRecord {
  readonly #storage: ItemStorage<T>;
  readonly #find: (messages: readonly NamedMessage[]) => readonly T[] | Promise<readonly T[]>;
  readonly #saving: Sequence;

  constructor(storage: ItemStorage<T>, find: (messages: readonly NamedMessage[]) => readonly T[] | Promise<readonly T[]>, saving: Sequence) {
    this.#saving = saving;
    this.#storage = storage;
    this.#find = find;
  }

  catchUp(): Promise<void> {
    return this.#saving.run(async () => {});
  }

  stateFor(messages: readonly NamedMessage[]): Promise<unknown> {
    return this.#saving.run(async () => this.#find(messages));
  }

  add(
    _id: string | null, messages: readonly NamedMessage[], prepare: (state: unknown) => Prepared | null, accept: (prepared: Prepared) => void,
  ): Promise<void> {
    return this.#saving.run(async () => {
      const items = await this.#find(messages);
      const prepared = prepare(items);
      if (prepared === null) return;
      await this.#store(items, prepared.state as readonly T[]);
      accept(prepared);
    });
  }

  async #store(before: readonly T[], after: readonly T[]): Promise<void> {
    const old = new Set(before);
    const kept = new Set(after.map(({ id }) => id));
    // Changed items are new objects, because `change` leaves the old ones as they are.
    for (const item of after) if (!old.has(item)) await this.#storage.save(item);
    for (const { id } of before) if (!kept.has(id)) await this.#storage.delete(id);
  }
}
