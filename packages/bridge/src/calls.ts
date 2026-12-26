/** Matches results with the calls that wait for them. */
export class PendingCalls<Result> {
  readonly #waiting = new Map<number, (result: Result) => void>();
  #last = 0;

  open(settle: (result: Result) => void): number {
    this.#waiting.set(++this.#last, settle);
    return this.#last;
  }

  /** Ignores calls it does not know, which an untrusted page could make up. */
  settle(call: number, result: Result): void {
    const settle = this.#waiting.get(call);
    this.#waiting.delete(call);
    settle?.(result);
  }

  settleAll(result: Result): void {
    for (const call of [...this.#waiting.keys()]) this.settle(call, result);
  }
}
