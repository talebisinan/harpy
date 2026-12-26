import type { NamedMessage } from "@harpy/protocol";
import { isJson } from "./json.ts";
import type { KeptState, StateKeeper, StateRecord, StateTarget } from "./state-storage.ts";
import type { Prepared } from "./running-feature.ts";
import { Sequence } from "./sequence.ts";

/** Messages that changed a state together, at their place in the order. */
export interface Entry {
  /** Counts up by one per state, from 1. */
  readonly position: number;
  /** The id that a browser submitted them under, if it chose one. */
  readonly id: string | null;
  readonly messages: readonly NamedMessage[];
}

export interface Recorded {
  readonly position: number;
  readonly state: unknown;
}

/**
 * Keeps what happened to each state in one order, for all servers of an app.
 * Everything in it is JSON.
 */
export interface Journal {
  /** The last kept state of `name`. Keeps `initial` as the first one if there is none. */
  open(name: string, initial: () => Promise<unknown>): Promise<Recorded>;
  /** The entries after `position`, in order. */
  readAfter(name: string, position: number): Promise<readonly Entry[]>;
  /** Adds an entry, unless its position is taken. Returns whether it did. */
  append(name: string, entry: Entry): Promise<boolean>;
  /** Keeps the state at a position, so that nobody has to go through everything before it. */
  keep(name: string, recorded: Recorded): Promise<void>;
  /** Calls `onChange` with the name of a state whenever a server has added an entry. */
  watch(onChange: (name: string) => void): Promise<void>;
}

const KEEP_EVERY = 100;
/** In case a server missed that something was added, for example while the connection was down. */
const LOOK_EVERY_MS = 5_000;

/** Keeps the states of server features in a journal, so that several servers share them and a restart loses nothing. */
export class JournalKeeper implements StateKeeper {
  readonly #journal: Journal;
  readonly #report: (error: unknown) => void;
  #looking: ReturnType<typeof setInterval> | undefined;

  constructor(journal: Journal, report: (error: unknown) => void) {
    this.#journal = journal;
    this.#report = report;
  }

  async open(name: string, initial: () => unknown): Promise<KeptState> {
    const { position, state } = await this.#journal.open(name, async () => {
      const first = await initial();
      requireJson(name, first);
      return first;
    });
    return { state, follow: target => new JournalReader(this.#journal, name, position, target, this.#report) };
  }

  watch(onChange: (name: string | null) => void): void {
    this.#journal.watch(onChange).catch(this.#report);
    this.#looking = setInterval(() => onChange(null), LOOK_EVERY_MS);
    this.#looking.unref();
  }

  close(): void {
    clearInterval(this.#looking);
  }
}

/** One state's part of the journal, as this server follows it. */
class JournalReader implements StateRecord {
  readonly #journal: Journal;
  readonly #name: string;
  readonly #target: StateTarget;
  readonly #report: (error: unknown) => void;
  #position: number;
  #kept: number;
  /** Entries are applied in order. */
  readonly #inOrder = new Sequence();

  constructor(journal: Journal, name: string, position: number, target: StateTarget, report: (error: unknown) => void) {
    this.#report = report;
    this.#journal = journal;
    this.#name = name;
    this.#target = target;
    this.#position = position;
    this.#kept = position;
  }

  /** Applies what other servers have added. */
  catchUp(): Promise<void> {
    return this.#inOrder.run(() => this.#catchUp());
  }

  async stateFor(): Promise<unknown> {
    await this.catchUp();
    return this.#target.state;
  }

  add(
    id: string | null, _messages: readonly NamedMessage[], prepare: (state: unknown) => Prepared | null, accept: (prepared: Prepared) => void,
  ): Promise<void> {
    return this.#inOrder.run(async () => {
      for (;;) {
        const prepared = prepare(this.#target.state);
        if (prepared === null) return;
        for (const { name, payload } of prepared.messages) requireJson(`payload of ${name}`, payload);
        const entry = { position: this.#position + 1, id, messages: prepared.messages };
        if (await this.#journal.append(this.#name, entry)) {
          this.#position = entry.position;
          accept(prepared);
          return this.#keepSometimes();
        }
        await this.#catchUp();
      }
    });
  }

  async #catchUp(): Promise<void> {
    for (const entry of await this.#journal.readAfter(this.#name, this.#position)) {
      if (entry.position !== this.#position + 1) {
        throw new Error(`The journal of "${this.#name}" has nothing at ${this.#position + 1} any more. Restart this server`);
      }
      this.#target.apply(entry.id, entry.messages);
      this.#position = entry.position;
    }
  }

  /** Not waited for, because the entries alone are enough. */
  #keepSometimes(): void {
    if (this.#position - this.#kept < KEEP_EVERY) return;
    this.#kept = this.#position;
    const { state } = this.#target;
    try {
      requireJson(this.#name, state);
    } catch (error) {
      return this.#report(error);
    }
    this.#journal.keep(this.#name, { position: this.#position, state }).catch(this.#report);
  }
}

/** What JSON changes would not be the same on the other servers. */
function requireJson(name: string, value: unknown): void {
  if (!isJson(value)) {
    throw new Error(`"${name}" has to be plain JSON data to be kept in a database, so no dates or maps`);
  }
}
