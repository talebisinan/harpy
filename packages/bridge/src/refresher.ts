import type { LoadedValue } from "./loaded-value.ts";
import type { Changes } from "./loaded-values.ts";
import type { LoadQueue } from "./load-queue.ts";

export interface RefresherOptions {
  readonly queue: LoadQueue;
  readonly changes: Changes;
  readonly report: (error: unknown) => void;
}

/**
 * Loads values again that miss a change, and shows all of them at once, so that a list fits its length.
 * Changes in quick succession share one round, and at least half of the time the database is left alone.
 */
export class Refresher {
  readonly #findOutdated: () => readonly LoadedValue<any>[];
  readonly #options: RefresherOptions;
  #isRunning = false;

  constructor(findOutdated: () => readonly LoadedValue<any>[], options: RefresherOptions) {
    this.#findOutdated = findOutdated;
    this.#options = options;
  }

  async refresh(): Promise<void> {
    if (this.#isRunning) return;
    this.#isRunning = true;
    try {
      for (let outdated = this.#findOutdated(); outdated.length > 0; outdated = this.#findOutdated()) {
        const startedAt = performance.now();
        await this.#loadAgain(outdated);
        await new Promise(resolve => setTimeout(resolve, performance.now() - startedAt));
      }
    } finally {
      this.#isRunning = false;
    }
  }

  async #loadAgain(values: readonly LoadedValue<any>[]): Promise<void> {
    const { queue, changes, report } = this.#options;
    const version = changes.count;
    const results = await Promise.allSettled(values.map(value => queue.run(value.load, () => value.isUsed)));
    for (const [index, result] of results.entries()) {
      const value = values[index]!;
      const isSkipped = result.status === "fulfilled" && result.value === null;
      if (isSkipped) continue;
      value.version = version;
      value.loadedAt = Date.now();
      if (result.status === "fulfilled") value.write({ status: "there", value: result.value!.value });
      // What is on screen stays there.
      else if (value.peek().status === "there") report(result.reason);
      else value.write({ status: "failed", error: result.reason });
    }
  }
}
