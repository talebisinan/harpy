import type { Schema } from "./messages.ts";
import { mapValues } from "./records.ts";
import type { Entity } from "./repository.ts";

type JsonObject = Readonly<Record<string, unknown>>;

/** The fields to change, and the id of the item they belong to. */
export type Changes<T extends Entity> = Partial<T> & Pick<T, "id">;

/**
 * Accepts any fields with an id, because the changed item is checked as a whole. A schema library's own
 * `partial` is no help: it can put defaults in place of fields that were left out.
 */
export function changesOf<T extends Entity>(item: Schema<T>): Schema<Changes<T>> {
  return withId(item, payload => {
    const given = Object.entries(payload).filter(([, value]) => value !== undefined);
    return Object.fromEntries(given) as Changes<T>;
  }, properties => ({ properties: mapValues(properties, ({ default: _, ...rest }) => rest) }));
}

export function idOf<T extends Entity>(item: Schema<T>): Schema<Pick<T, "id">> {
  return withId(item, ({ id }) => ({ id }) as Pick<T, "id">, ({ id }) => ({ properties: { id }, additionalProperties: false }));
}

/** A schema for objects that need nothing but an id. `describe` tells agents about them, given the fields of an item. */
function withId<P>(
  item: Schema<unknown>,
  pick: (payload: JsonObject & Entity) => P,
  describe: (properties: Readonly<Record<string, JsonObject>>) => JsonObject,
): Schema<P> {
  const { jsonSchema } = item["~standard"];
  return {
    "~standard": {
      validate: payload => (hasId(payload) ? { value: pick(payload) } : { issues: [{ message: "An id is needed", path: ["id"] }] }),
      ...(jsonSchema && {
        jsonSchema: {
          input: options => {
            const { properties } = jsonSchema.input(options) as { properties: Record<string, JsonObject> };
            return { type: "object", required: ["id"], ...describe(properties) };
          },
        },
      }),
    },
  };
}

function hasId(payload: unknown): payload is JsonObject & Entity {
  return typeof payload === "object" && payload !== null && "id" in payload && ["string", "number"].includes(typeof payload.id);
}
