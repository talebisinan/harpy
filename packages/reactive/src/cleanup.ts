import { untracked } from "./graph.ts";
import { Scope, type Owned } from "./scope.ts";

class Cleanup implements Owned {
  nextOwned: Owned | null = null;
  readonly #run: () => void;

  constructor(run: () => void) {
    this.#run = run;
  }

  dispose(): void {
    // Often a watcher is just running, and must not wait for what only the cleanup reads.
    untracked(this.#run);
  }
}

/** Runs `cleanup` when the surrounding component, row or watcher run ends. What it reads wakes nobody. */
export function onCleanup(cleanup: () => void): void {
  const scope = Scope.current;
  if (scope === null) throw new Error("onCleanup must be called inside a component or watcher");
  scope.own(new Cleanup(cleanup));
}
