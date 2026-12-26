type Kind = "block" | "id" | "memory" | "state";

interface Remembered {
  readonly kind: Kind;
  readonly value: unknown;
}

let current: Memory | null = null;

/**
 * What a part of the UI remembers while it is not there. When the part is
 * created again, it runs the same code, so whatever it asks for in the same
 * order gets what it had. Nothing is remembered where no memory is in use.
 */
export class Memory {
  #things: Remembered[] = [];
  #rows: Map<unknown, Memory> | null = null;
  #position = 0;
  #owner: unknown = null;

  static get current(): Memory | null {
    return current;
  }

  /** Runs `create` from the start of this memory. */
  run<T>(create: () => T): T {
    this.#position = 0;
    const previous = enterMemory(this);
    try {
      return create();
    } finally {
      // Things past this point belong to a longer past.
      this.#things.length = this.#position;
      enterMemory(previous);
    }
  }

  /** The thing that was here the last time, or a new one. */
  remember<T>(kind: Kind, create: () => T): T {
    const position = this.#position++;
    const known = this.#things[position];
    if (known?.kind === kind) return known.value as T;
    const value = create();
    this.#things[position] = { kind, value };
    return value;
  }

  /** The memory of a part inside this one. It starts empty if something else was here. */
  part(owner: unknown): Memory {
    const part = this.remember("memory", () => new Memory());
    if (part.#owner !== owner) part.forget();
    part.#owner = owner;
    return part;
  }

  row(key: unknown): Memory {
    this.#rows ??= new Map();
    let row = this.#rows.get(key);
    if (row === undefined) this.#rows.set(key, (row = new Memory()));
    return row;
  }

  forgetRow(key: unknown): void {
    this.#rows?.delete(key);
  }

  /** Forgets the rows that did not come back. */
  keepRows(keys: ReadonlySet<unknown>): void {
    for (const key of this.#rows?.keys() ?? []) if (!keys.has(key)) this.#rows!.delete(key);
  }

  forget(): void {
    this.#things = [];
    this.#rows = null;
  }
}

/** Uses `memory` from now on, until it is called with the result. */
export function enterMemory(memory: Memory | null): Memory | null {
  const previous = current;
  current = memory;
  return previous;
}

/** Creates something, or returns what a part that comes back had here. */
export function remember<T>(kind: Kind, create: () => T): T {
  return current === null ? create() : current.remember(kind, create);
}
