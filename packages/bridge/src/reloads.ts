import type { ReloadMemory } from "./reload-memory.ts";

/** What keeps the states of features while a page loads its new code. */
export interface Reloads {
  /** For the features that run in the page itself. */
  readonly memory: ReloadMemory;
  /** Whether the page has just loaded new code. It shows its last screen until its features are there. */
  readonly hasReloaded: boolean;
  /** Whether the page is about to. */
  readonly isReloading: boolean;
  /** Also keeps the states in this worker, which has not been sent anything yet. */
  include(worker: Worker): void;
}

/** Only there during development. */
export let reloads: Reloads | undefined;

export function setReloads(value: Reloads): void {
  reloads = value;
}
