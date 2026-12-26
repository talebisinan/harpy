import type { User } from "@harpy/protocol";
import type { Actions, StateStorage } from "./feature.ts";
import { changesOf, idOf, type Changes } from "./item-schemas.ts";
import { check, Refused, type Schema } from "./messages.ts";
import { isPaged, openRepository, type AnyRepository, type Entity } from "./repository.ts";

export type Items<T> = readonly T[];

/** The messages that every feature with a list of items understands. */
export type ItemMessages<T extends Entity> = {
  readonly add: T;
  readonly update: Changes<T>;
  readonly remove: Pick<T, "id">;
};

export type RepositoryChoice<R> = R | ((user: User) => R);

export function itemActions<T extends Entity>(schema: Schema<T>): Actions<Items<T>, ItemMessages<T>> {
  return {
    add: {
      description: "Add an item. Choose a new id, such as a UUID",
      inputSchema: schema,
      change(items, item) {
        if (findIndex(items, item.id) !== -1) throw new Refused(`The id ${item.id} is taken`);
        return [...items, item];
      },
    },
    update: {
      description: "Update an item. Send its id and only the fields to change",
      inputSchema: changesOf(schema),
      change(items, changes) {
        const index = requireIndex(items, changes.id);
        const old = items[index]!;
        return items.with(index, check(schema, { ...old, ...changes, id: old.id }));
      },
    },
    remove: {
      description: "Remove an item",
      inputSchema: idOf(schema),
      // It cannot be undone.
      agents: "askFirst",
      change: (items, { id }) => items.toSpliced(requireIndex(items, id), 1),
    },
  };
}

export function storageOf<T extends Entity>(repository: RepositoryChoice<AnyRepository<T>>): StateStorage {
  if (typeof repository !== "function") {
    return { isPersonal: false, isPaged: () => isPaged(repository), open: (_, report) => openRepository(repository, { source: repository, user: null }, report) };
  }
  return {
    isPersonal: true,
    isPaged: user => user !== null && isPaged(repository(user)),
    open: (user, report) => openRepository(repository(user!), { source: repository, user: user!.id }, report),
  };
}

/** Forms send every id as text. */
function findIndex(items: Items<Entity>, id: Entity["id"]): number {
  return items.findIndex(item => String(item.id) === String(id));
}

function requireIndex(items: Items<Entity>, id: Entity["id"]): number {
  const index = findIndex(items, id);
  if (index === -1) throw new Refused(`There is no item with the id ${id}`);
  return index;
}
