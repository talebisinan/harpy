import { createState, type State } from "@harpy/reactive";
import type { OnWait } from "./loaded-values.ts";

/** Where a view reads the state of a feature that it follows: the feature itself, or a copy of its state. */
export interface Followed {
  liveState(onWait?: OnWait): (query?: object) => unknown;
  /** Keeps it until the returned function is called. */
  use(): () => void;
}

/** Each ends a sentence that begins with what cannot follow what. */
export const PROBLEMS = {
  failedToStart: "which could not start",
  paged: "which loads its items page by page. Such a list can only be followed on the server",
  notPlainData: "whose state is not plain data, so it cannot go to another place",
  unknownOnPage: "which runs on the page, but the page does not know it. Give it to `mount` in main.ts",
};

/** Why a view cannot have the state of a feature that it follows. Without a problem, the person may not use that feature. */
export class NoState extends Error {
  readonly problem: string | null;

  constructor(problem: string | null = null) {
    super(problem ?? "The person may not use the feature");
    this.problem = problem;
  }
}

/**
 * The state of a feature that runs in another place of the same browser, for the views here
 * that follow it. They share one copy, which is gone once none of them is left.
 */
export class StateCopy implements Followed {
  readonly #arrival = Promise.withResolvers<Followed>();
  readonly #onUnused: () => void;
  #state: State<unknown> | null = null;
  #users = 0;

  constructor(onUnused: () => void) {
    this.#onUnused = onUnused;
    // The views that waited for it can be gone by the time it fails.
    this.#arrival.promise.catch(() => {});
  }

  /** What to read, once there is something: this copy, or the feature itself if it turns out to run here. */
  get source(): Promise<Followed> {
    return this.#arrival.promise;
  }

  receive(state: unknown): void {
    if (this.#state !== null) return this.#state.set(state);
    this.#state = createState(state);
    this.#arrival.resolve(this);
  }

  /** The feature runs here after all, so nothing has to be copied. */
  readFrom(feature: Promise<Followed>): void {
    this.#arrival.resolve(feature);
  }

  /** Views that have a state keep it. */
  fail(reason: NoState): void {
    this.#arrival.reject(reason);
  }

  liveState(): () => unknown {
    const state = this.#state!;
    return () => state();
  }

  use(): () => void {
    this.#users++;
    let isUsed = true;
    return () => {
      if (!isUsed) return;
      isUsed = false;
      if (--this.#users === 0) this.#onUnused();
    };
  }
}
