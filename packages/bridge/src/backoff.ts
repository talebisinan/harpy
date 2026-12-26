const FIRST_MS = 250;
const LONGEST_MS = 5000;

/** How long to wait before trying to connect again. Each wait is longer than the one before, up to five seconds. */
export class Backoff {
  #next = FIRST_MS;

  /** The next wait. It varies a little, so that not everybody comes back at once after a server restarts. */
  next(): number {
    const wait = this.#next;
    this.#next = Math.min(wait * 2, LONGEST_MS);
    return wait * (0.75 + Math.random() / 4);
  }

  reset(): void {
    this.#next = FIRST_MS;
  }
}
