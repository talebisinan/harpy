import type { Frame } from "./frames.ts";

/** Numbers outgoing messages and keeps them until the other side has them. */
export class Outbox<M> {
  #frames: Frame<M>[] = [];
  #last = 0;

  get size(): number {
    return this.#frames.length;
  }

  add(message: M): Frame<M> {
    const frame = { number: ++this.#last, message };
    this.#frames.push(frame);
    return frame;
  }

  confirm(number: number): void {
    this.#frames = this.#frames.filter(frame => frame.number > number);
  }

  /** Everything not confirmed yet, oldest first. */
  pending(): readonly Frame<M>[] {
    return this.#frames;
  }

  clear(): void {
    this.#frames = [];
    this.#last = 0;
  }
}

/** Lets each numbered message through once, even when it is sent again. */
export class Inbox {
  #received = 0;

  get received(): number {
    return this.#received;
  }

  accept(number: number): boolean {
    if (number <= this.#received) return false;
    if (number !== this.#received + 1) throw new Error(`Expected message ${this.#received + 1} but got ${number}`);
    this.#received = number;
    return true;
  }

  clear(): void {
    this.#received = 0;
  }
}
