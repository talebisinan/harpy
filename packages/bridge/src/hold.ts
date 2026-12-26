/** Longer than most queries take. After that, a view shows what it has. */
const LONGEST_WAIT_MS = 1_000;

/**
 * Holds back what a view has to tell its page while the view waits for something from the
 * database, so that the page never shows a list without its items.
 */
export class Hold {
  /** Brings the view up to date, which can make it wait for more. */
  readonly #update: () => void;
  readonly #held: (() => void)[] = [];
  #waiting = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #released: PromiseWithResolvers<void> | null = null;

  constructor(update: () => void) {
    this.#update = update;
  }

  /** Settles when nothing is held back any more. Null if that is so now. */
  get whenReleased(): Promise<void> | null {
    return this.#released?.promise ?? null;
  }

  /** Does something now, or as soon as nothing is missing any more. */
  readonly run = (action: () => void): void => {
    if (this.#released === null) action();
    else this.#held.push(action);
  };

  readonly until = (arrival: Promise<void>): void => {
    if (this.#released === null) {
      this.#released = Promise.withResolvers();
      this.#timer = setTimeout(() => this.release(), LONGEST_WAIT_MS);
    }
    const released = this.#released;
    this.#waiting++;
    void arrival.then(() => {
      // It took too long, and something else may be waiting by now.
      if (this.#released !== released) return;
      this.#update();
      this.#waiting--;
      if (this.#waiting === 0) this.release();
    });
  };

  release(): void {
    const released = this.#released;
    if (released === null) return;
    clearTimeout(this.#timer);
    this.#released = null;
    this.#waiting = 0;
    for (const action of this.#held.splice(0)) action();
    released.resolve();
  }
}
