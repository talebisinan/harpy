import { StateNode } from "@harpy/reactive";

export type LoadResult<V> =
  | { readonly status: "missing" }
  | { readonly status: "there"; readonly value: V }
  | { readonly status: "failed"; readonly error: unknown };

/** Something from the database. It knows whether anybody is looking at it, which is whoever reads it live. */
export class LoadedValue<V> extends StateNode<LoadResult<V>> {
  readonly load: () => Promise<V>;
  /** How many changes had happened when it was last asked for. Later ones may be missing in it. */
  version = 0;
  loadedAt = 0;
  isUsed = false;
  /** While it is on its way for the first time. */
  loading: Promise<void> | null = null;
  readonly #onUse: (value: LoadedValue<V>) => void;

  constructor(load: () => Promise<V>, onUse: (value: LoadedValue<V>) => void) {
    super({ status: "missing" });
    this.load = load;
    this.#onUse = onUse;
  }

  protected override onObserved(): void {
    this.isUsed = true;
    this.#onUse(this);
  }

  protected override onUnobserved(): void {
    this.isUsed = false;
    this.#onUse(this);
  }
}
