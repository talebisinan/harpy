import type { Outcome } from "@harpy/protocol";

/** How many submissions stay known, so that one sent again after a lost connection is not applied twice. */
const REMEMBERED_SUBMISSIONS = 1000;

/** What became of the messages that browsers submitted under an id. */
export class SubmissionLog {
  readonly #outcomes = new Map<string, Promise<Outcome>>();
  readonly #applied = new Set<string>();

  get isEmpty(): boolean {
    return this.#outcomes.size === 0;
  }

  /** Performs a submission once, however often it arrives. */
  once(id: string, perform: () => Promise<Outcome>): Promise<Outcome> {
    let outcome = this.#outcomes.get(id);
    if (outcome !== undefined) return outcome;
    outcome = perform();
    this.#outcomes.set(id, outcome);
    if (this.#outcomes.size > REMEMBERED_SUBMISSIONS) {
      const [oldest] = this.#outcomes.keys();
      this.#outcomes.delete(oldest!);
      this.#applied.delete(oldest!);
    }
    return outcome;
  }

  markApplied(id: string): void {
    this.#applied.add(id);
  }

  isApplied(id: string): boolean {
    return this.#applied.has(id);
  }
}
