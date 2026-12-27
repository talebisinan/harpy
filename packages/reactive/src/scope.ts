/** Something that ends together with the scope it was created in, such as a watcher. */
export interface Owned {
  /** Used by the scope, which chains what it owns instead of keeping an array for each row. */
  nextOwned: Owned | null;
  dispose(): void;
  /** Lets go of what it holds for others. Only for what is disposed, and whose nodes are removed. */
  forget?(): void;
}

/** What code is running for. Most watchers never need a scope, so they create it on demand. */
interface Owner {
  readonly scope: Scope;
}

let current: Owner | null = null;

/** Makes everything created from now on belong to `owner`, until `leaveOwner` is given the result. */
export function enterOwner(owner: Owner): Owner | null {
  const previous = current;
  current = owner;
  return previous;
}

export function leaveOwner(previous: Owner | null): void {
  current = previous;
}

/** Owns everything created while it runs, so that one call disposes all of it. */
export class Scope implements Owned, Owner {
  nextOwned: Owned | null = null;
  #newest: Owned | null = null;
  /** The newest of what was disposed together with the scope, still linked to the rest. Undefined until then. */
  #finished: Owned | null | undefined = undefined;

  /** A scope with a parent ends with it at the latest. */
  constructor(parent: Scope | null = Scope.current) {
    parent?.own(this);
  }

  static get current(): Scope | null {
    return current === null ? null : current.scope;
  }

  get scope(): Scope {
    return this;
  }

  run<T>(fn: () => T): T {
    if (this.#finished !== undefined) throw new Error("Cannot run inside a disposed scope");
    const previous = enterOwner(this);
    try {
      return fn();
    } finally {
      leaveOwner(previous);
    }
  }

  /** Ends `owned` together with this scope. */
  own(owned: Owned): void {
    owned.nextOwned = this.#newest;
    this.#newest = owned;
  }

  /** Disposes what it owns, newest first, leaving the scope ready for another run. */
  reset(): void {
    let owned = this.#newest;
    this.#newest = null;
    while (owned !== null) {
      const next: Owned | null = owned.nextOwned;
      owned.nextOwned = null;
      owned.dispose();
      owned = next;
    }
  }

  dispose(): void {
    if (this.#finished !== undefined) return;
    const newest = this.#newest;
    this.#finished = newest;
    // Taken off first, so that reset() and own() never reach what is disposed here.
    this.#newest = null;
    // Still linked to each other, so that a list can hold on to one finished row as a whole.
    for (let owned = newest; owned !== null; owned = owned.nextOwned) owned.dispose();
  }

  forget(): void {
    for (let owned = this.#finished ?? null; owned !== null; owned = owned.nextOwned) owned.forget?.();
  }
}
