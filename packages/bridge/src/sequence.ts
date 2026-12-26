/** Does one thing at a time, in the order they were asked for. A failure does not stop the next one. */
export class Sequence {
  #last: Promise<unknown> = Promise.resolve();

  run<T>(action: () => Promise<T>): Promise<T> {
    const result = this.#last.then(action);
    this.#last = result.catch(() => {});
    return result;
  }
}
