/** Few enough to leave the database free for others. */
const MOST_AT_ONCE = 6;

interface Waiting {
  readonly isWanted: () => boolean;
  readonly start: () => Promise<void>;
  readonly skip: () => void;
}

/**
 * Loads a few things at a time, the latest request first. While somebody scrolls
 * quickly, that is where they are now, and what they have passed is not loaded at all.
 */
export class LoadQueue {
  readonly #waiting: Waiting[] = [];
  #running = 0;

  /** Returns null if nobody wanted it any more when it was its turn. */
  run<V>(load: () => Promise<V>, isWanted: () => boolean): Promise<{ readonly value: V } | null> {
    const { promise, resolve, reject } = Promise.withResolvers<{ readonly value: V } | null>();
    this.#waiting.push({ isWanted, start: () => load().then(value => resolve({ value }), reject), skip: () => resolve(null) });
    this.#next();
    return promise;
  }

  #next(): void {
    while (this.#running < MOST_AT_ONCE) {
      const waiting = this.#waiting.pop();
      if (waiting === undefined) return;
      if (!waiting.isWanted()) {
        waiting.skip();
        continue;
      }
      this.#running++;
      void waiting.start().finally(() => {
        this.#running--;
        this.#next();
      });
    }
  }
}
