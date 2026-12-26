/** Something that ends together with the scope it was created in, such as a watcher. */
export interface Owned {
  /** Used by the scope, which chains what it owns instead of keeping an array for each row. */
  nextOwned: Owned | null;
  dispose(): void;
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
  #disposed = false;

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
    if (this.#disposed) throw new Error("Cannot run inside a disposed scope");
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
    if (this.#disposed) return;
    this.#disposed = true;
    this.reset();
  }
}
