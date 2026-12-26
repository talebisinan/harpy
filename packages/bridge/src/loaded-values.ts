import { LoadedValue } from "./loaded-value.ts";
import type { LoadQueue } from "./load-queue.ts";

/** How long something stays usable after nobody looks at it any more, for example while scrolling up and down. */
const KEEP_MS = 10_000;
const MOST_UNUSED = 20;

/** Counts the changes to what is in the database. */
export interface Changes {
  readonly count: number;
}

export interface LoadingOptions {
  readonly queue: LoadQueue;
  readonly changes: Changes;
  /** Called when something in use turned out to miss a change. */
  readonly onOutdated: () => void;
}

/** Told what has to arrive before a view is complete. */
export type OnWait = (arrival: Promise<void>) => void;

/** Values that are loaded when somebody reads them, and then follow every change together. */
export class LoadedValues<K, V> {
  readonly #load: (key: K) => Promise<V>;
  readonly #options: LoadingOptions;
  readonly #values = new Map<K, LoadedValue<V>>();
  /** The one that was used last comes last. */
  readonly #unused = new Map<K, LoadedValue<V>>();
  #isRefreshing = false;

  constructor(load: (key: K) => Promise<V>, options: LoadingOptions) {
    this.#load = load;
    this.#options = options;
  }

  get isEmpty(): boolean {
    return this.#values.size === 0;
  }

  get isUsed(): boolean {
    return this.#values.size > this.#unused.size;
  }

  /** Whether reading it needs no loading. */
  has(key: K): boolean {
    return this.#values.has(key) && this.#find(key).peek().status !== "missing";
  }

  /**
   * The value, live, or undefined until it has arrived. Throws if it could not be loaded.
   * With `onWait`, a view waits for it. Without, it is not loaded if nobody looks at it any more by then.
   */
  read(key: K, onWait?: OnWait): V | undefined {
    const value = this.#find(key);
    // First, so that it counts as used when its turn comes.
    const result = value.read();
    if (result.status === "failed") throw result.error;
    if (result.status === "there") return result.value;
    const arrival = this.#loadFirst(value, onWait !== undefined);
    onWait?.(arrival);
    return undefined;
  }

  /** Has a value loaded that will be read soon. */
  prepare(key: K, onWait?: OnWait): void {
    const value = this.#find(key);
    if (value.peek().status === "missing") {
      const arrival = this.#loadFirst(value, true);
      onWait?.(arrival);
    }
  }

  /** The values in use that miss a change. */
  get outdated(): readonly LoadedValue<V>[] {
    const { changes } = this.#options;
    return [...this.#values.values()].filter(value => value.isUsed && value.peek().status !== "missing" && value.version < changes.count);
  }

  #find(key: K): LoadedValue<V> {
    const known = this.#values.get(key);
    if (known !== undefined && !this.#isTooOld(known)) return known;
    this.#unused.delete(key);
    const value = new LoadedValue<V>(() => this.#load(key), value => this.#onUse(key, value));
    this.#values.set(key, value);
    this.#onUse(key, value);
    return value;
  }

  /** Those in use are kept up to date, so only the others can be. */
  #isTooOld(value: LoadedValue<V>): boolean {
    if (value.isUsed || value.loading !== null) return false;
    const { status } = value.peek();
    return status === "failed" || (status === "there" && (value.version < this.#options.changes.count || Date.now() - value.loadedAt > KEEP_MS));
  }

  #onUse(key: K, value: LoadedValue<V>): void {
    if (this.#values.get(key) !== value) return;
    this.#unused.delete(key);
    if (value.isUsed) return;
    this.#unused.set(key, value);
    if (this.#unused.size <= MOST_UNUSED) return;
    const [oldest] = this.#unused.keys();
    this.#unused.delete(oldest!);
    this.#values.delete(oldest!);
  }

  #loadFirst(value: LoadedValue<V>, isNeeded: boolean): Promise<void> {
    return (value.loading ??= this.#startLoading(value, isNeeded));
  }

  async #startLoading(value: LoadedValue<V>, isNeeded: boolean): Promise<void> {
    const { queue, changes, onOutdated } = this.#options;
    let isSkipped = false;
    try {
      const loaded = await queue.run(() => {
        value.version = changes.count;
        return value.load();
      }, () => isNeeded || value.isUsed);
      isSkipped = loaded === null;
      if (loaded !== null) value.write({ status: "there", value: loaded.value });
    } catch (error) {
      value.write({ status: "failed", error });
    }
    value.loadedAt = Date.now();
    value.loading = null;
    if (!value.isUsed) return;
    // Somebody came back to it just after it was skipped.
    if (isSkipped) await this.#loadFirst(value, isNeeded);
    else if (value.version < changes.count) onOutdated();
  }
}
