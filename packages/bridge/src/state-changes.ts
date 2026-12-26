import type { RecordedChange } from "@harpy/protocol";

const MOST_CHANGES = 50;
const LONGEST_VALUE = 500;

interface Found {
  readonly changes: readonly RecordedChange[];
  readonly hasMoreChanges: boolean;
}

/**
 * Lists what is different between two states. Parts that are the same object are skipped,
 * so this is fast as long as actions leave the old state as it is, which they have to do anyway.
 */
export function findChanges(before: unknown, after: unknown): Found {
  const comparison = new Comparison();
  comparison.compare("", before, after);
  return { changes: comparison.changes, hasMoreChanges: comparison.isFull };
}

type Fields = Readonly<Record<string, unknown>>;

class Comparison {
  readonly changes: RecordedChange[] = [];
  isFull = false;

  compare(path: string, before: unknown, after: unknown): void {
    if (this.isFull || Object.is(before, after)) return;
    if (Array.isArray(before) && Array.isArray(after)) return this.#compareLists(path, before, after);
    if (!isFields(before) || !isFields(after)) return this.#add(path, before, after);
    for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
      this.compare(path === "" ? name : `${path}.${name}`, before[name], after[name]);
    }
  }

  #compareLists(path: string, before: readonly unknown[], after: readonly unknown[]): void {
    // Most messages change one place in a list, so both ends are usually the same.
    let start = 0;
    while (start < before.length && start < after.length && Object.is(before[start], after[start])) start++;
    let end = 0;
    const longest = Math.min(before.length, after.length) - start;
    while (end < longest && Object.is(before.at(-1 - end), after.at(-1 - end))) end++;
    const [old, now] = [before.slice(start, before.length - end), after.slice(start, after.length - end)];
    const [oldById, nowById] = [byId(old), byId(now)];
    if (oldById === null || nowById === null) {
      for (let index = 0; index < Math.max(old.length, now.length) && !this.isFull; index++) {
        this.compare(`${path}[${start + index}]`, old[index], now[index]);
      }
      return;
    }
    const count = this.changes.length;
    for (const [id, item] of oldById) if (!nowById.has(id)) this.#add(`${path}[${id}]`, item, undefined);
    for (const [id, item] of nowById) {
      if (this.isFull) return;
      this.compare(`${path}[${id}]`, oldById.get(id), item);
    }
    // The same items in another order.
    if (this.changes.length === count) this.#add(`${path === "" ? "" : `${path}.`}order`, [...oldById.keys()], [...nowById.keys()]);
  }

  #add(path: string, before: unknown, after: unknown): void {
    if (this.changes.length === MOST_CHANGES) this.isFull = true;
    else this.changes.push({ path, before: shorten(before, LONGEST_VALUE), after: shorten(after, LONGEST_VALUE) });
  }
}

/** Null if the items have no ids that tell them apart. */
function byId(items: readonly unknown[]): Map<string, unknown> | null {
  const found = new Map<string, unknown>();
  for (const item of items) {
    const id = isFields(item) ? item["id"] : undefined;
    if (typeof id !== "string" && typeof id !== "number") return null;
    found.set(String(id), item);
  }
  return found.size === items.length ? found : null;
}

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && [Object.prototype, null].includes(Object.getPrototypeOf(value));
}

/** Writes a value as JSON, but reads no more of it than is shown. Null for `undefined`. */
export function shorten(value: unknown, longest: number): string | null {
  if (value === undefined) return null;
  const parts: string[] = [];
  let length = 0;
  const write = (text: string) => {
    parts.push(text);
    length += text.length;
  };
  const list = (open: string, close: string, count: number, writeEach: (index: number) => void) => {
    write(open);
    for (let index = 0; index < count && length <= longest; index++) {
      if (index > 0) write(", ");
      writeEach(index);
    }
    write(close);
  };
  const visit = (value: unknown, around: readonly unknown[]): void => {
    if (typeof value === "string") return write(JSON.stringify(value.slice(0, longest + 1)));
    if (typeof value !== "object" || value === null) return write(String(value));
    if (around.includes(value)) return write("(itself)");
    const inside = [...around, value];
    if (Array.isArray(value)) return list("[", "]", value.length, index => visit(value[index], inside));
    if (value instanceof Date) return write(Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString());
    if (value instanceof Map || value instanceof Set) {
      write(value instanceof Map ? "Map " : "Set ");
      return visit([...value], inside);
    }
    const names = Object.keys(value);
    list("{ ", " }", names.length, index => {
      write(`${names[index]}: `);
      visit((value as Fields)[names[index]!], inside);
    });
  };
  visit(value, []);
  const text = parts.join("");
  return text.length > longest ? `${text.slice(0, longest)}…` : text;
}
