import type { NamedMessage } from "@harpy/protocol";
import type { Prepared } from "./running-feature.ts";

/** Where states are kept outside this process, in one order for all servers. */
export interface StateKeeper {
  /** Finds a state. `initial` gives the first one if there is none yet. */
  open(name: string, initial: () => unknown): Promise<KeptState>;
  /** Calls `onChange` when another server may have changed a state. Null stands for any of them. */
  watch(onChange: (name: string | null) => void): void;
}

export interface KeptState {
  readonly state: unknown;
  /** Applies everything that happened since, once `catchUp` is called. */
  follow(target: StateTarget): StateRecord;
}

/** What messages from other servers are applied to. */
export interface StateTarget {
  readonly state: unknown;
  apply(id: string | null, messages: readonly NamedMessage[]): void;
}

export interface StateRecord {
  /** Finishes what is being recorded, and applies what other servers did. */
  catchUp(): Promise<void>;
  /** The state that these messages would find now, or as much of it as they are about. */
  stateFor(messages: readonly NamedMessage[]): Promise<unknown>;
  /**
   * Records what `prepare` makes of the state as the next change, and then calls `accept`.
   * It may ask again, because another server was faster and the state has changed.
   * With null it stops.
   */
  add(
    id: string | null, messages: readonly NamedMessage[], prepare: (state: unknown) => Prepared | null, accept: (prepared: Prepared) => void,
  ): Promise<void>;
}
