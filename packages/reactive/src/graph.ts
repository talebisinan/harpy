import { currentErrorHandler, enterErrorHandler, handleError } from "./errors.ts";
import { enterMemory, remember } from "./memory.ts";
import { enqueue, type Task } from "./scheduler.ts";
import { enterOwner, leaveOwner, Scope, type Owned } from "./scope.ts";

/** A value that can change over time. Calling it reads the value and, inside a derived value or watcher, subscribes to it. */
export type Live<T> = () => T;

export interface State<T> extends Live<T> {
  set(value: T): void;
  update(change: (current: T) => T): void;
  /**
   * Whether the state currently holds `value`. A reader is told only when its
   * own answer changes, so one of 1,000 rows can ask "am I selected?" cheaply.
   */
  is(value: T): boolean;
}

export type Equals<T> = (a: T, b: T) => boolean;

/**
 * Writes push only a "something may have changed" mark. Values are pulled when
 * needed, so each computation runs at most once per change and never sees a
 * mix of old and new inputs.
 */
const Freshness = { Clean: 0, Check: 1, Dirty: 2 } as const;
type Freshness = (typeof Freshness)[keyof typeof Freshness];

/**
 * One subscription. It sits in two lists at once, the observer's inputs and the
 * source's observers, so it can be removed without searching either.
 */
interface Link {
  readonly source: Source;
  readonly observer: Computation;
  /** The observer's run that last read the source. */
  runId: number;
  nextInput: Link | null;
  previousObserver: Link | null;
  nextObserver: Link | null;
}

let observer: Computation | null = null;
let lastRun = 0;
let nextId = 0;

class Source {
  /** The newest and the oldest subscription. Observers are told oldest first. */
  #newest: Link | null = null;
  #oldest: Link | null = null;
  /** The run that read this source last, to subscribe once however often it reads. */
  #readBy = 0;

  track(): void {
    if (observer === null || this.#readBy === observer.runId) return;
    this.#readBy = observer.runId;
    observer.dependOn(this);
  }

  /** Brings the value up to date. Plain states always are. */
  refresh(): void {}

  attach(link: Link): void {
    link.previousObserver = this.#newest;
    if (this.#newest === null) {
      this.#oldest = link;
      this.onObserved();
    } else this.#newest.nextObserver = link;
    this.#newest = link;
  }

  detach({ previousObserver, nextObserver }: Link): void {
    if (previousObserver === null) this.#oldest = nextObserver;
    else previousObserver.nextObserver = nextObserver;
    if (nextObserver === null) this.#newest = previousObserver;
    else nextObserver.previousObserver = previousObserver;
    if (this.#oldest === null) this.onUnobserved();
  }

  /** Called when the first subscription starts. */
  protected onObserved(): void {}

  /** Called when the last subscription ends. */
  protected onUnobserved(): void {}

  notify(state: Freshness): void {
    for (let link = this.#oldest; link !== null; link = link.nextObserver) {
      // A running observer has not read this source yet, so it will see the new value anyway.
      if (link.runId === link.observer.runId) link.observer.mark(state);
    }
  }
}

/** Whether a state holds one particular value. Kept only while something observes it. */
class Match<T> extends Source {
  readonly #value: T;
  readonly #matches: Map<T, Match<T>>;

  constructor(value: T, matches: Map<T, Match<T>>) {
    super();
    this.#value = value;
    this.#matches = matches;
  }

  protected override onUnobserved(): void {
    this.#matches.delete(this.#value);
  }
}

/** The value behind a state, for code that creates many and does not need `set` and `update`. */
export class StateNode<T> extends Source {
  #value: T;
  readonly #equals: Equals<T>;
  #matches: Map<T, Match<T>> | null = null;

  constructor(value: T, equals: Equals<T> = Object.is) {
    super();
    this.#value = value;
    this.#equals = equals;
  }

  read(): T {
    this.track();
    return this.#value;
  }

  write(value: T): void {
    if (observer instanceof DerivedNode) {
      throw new Error("A derived value must not write to a state");
    }
    const previous = this.#value;
    if (this.#equals(previous, value)) return;
    this.#value = value;
    this.notify(Freshness.Dirty);
    if (this.#matches !== null) {
      this.#matches.get(previous)?.notify(Freshness.Dirty);
      this.#matches.get(value)?.notify(Freshness.Dirty);
    }
  }

  is(value: T): boolean {
    // Matches are found by identity, which says nothing under other rules of equality.
    if (this.#equals !== Object.is) return this.#equals(this.read(), value);
    if (observer !== null) {
      this.#matches ??= new Map();
      let match = this.#matches.get(value);
      if (match === undefined) this.#matches.set(value, (match = new Match(value, this.#matches)));
      match.track();
    }
    return Object.is(this.#value, value);
  }

  peek(): T {
    return this.#value;
  }
}

abstract class Computation implements Owned {
  nextOwned: Owned | null = null;
  /** Identifies the current run. Changes every time, so that inputs are collected afresh. */
  runId = 0;
  #firstInput: Link | null = null;
  /** The last input confirmed by the current run. Inputs after it are left over from the previous run. */
  #lastInput: Link | null = null;
  #state: Freshness = Freshness.Dirty;
  #running = false;
  protected disposed = false;

  protected abstract onStale(): void;
  protected abstract execute(): void;

  dependOn(source: Source): void {
    if (this.disposed) return;
    const last = this.#lastInput;
    const expected = last === null ? this.#firstInput : last.nextInput;
    // Most runs read the same inputs in the same order, so the old links still fit.
    if (expected !== null && expected.source === source) {
      expected.runId = this.runId;
      this.#lastInput = expected;
      return;
    }
    const link: Link = { source, observer: this, runId: this.runId, nextInput: expected, previousObserver: null, nextObserver: null };
    if (last === null) this.#firstInput = link;
    else last.nextInput = link;
    this.#lastInput = link;
    source.attach(link);
  }

  mark(state: Freshness): void {
    const wasClean = this.#state === Freshness.Clean;
    if (state > this.#state) this.#state = state;
    if (wasClean) this.onStale();
  }

  /** Runs if an input changed. */
  refresh(): void {
    if (this.#running) throw new Error("A derived value depends on itself");
    if (this.disposed) return;
    if (this.#state === Freshness.Check) {
      for (let link = this.#firstInput; link !== null; link = link.nextInput) {
        link.source.refresh();
        // A source that really changed has marked this node dirty by now.
        if ((this.#state as Freshness) === Freshness.Dirty) break;
      }
    }
    const mustRun = this.#state === Freshness.Dirty;
    this.#state = Freshness.Clean;
    if (mustRun) this.#collectInputs();
  }

  #collectInputs(): void {
    const previous = observer;
    observer = this;
    this.runId = ++lastRun;
    this.#lastInput = null;
    this.#running = true;
    try {
      this.execute();
    } finally {
      this.#running = false;
      observer = previous;
      // Disposing during the run has dropped every input already.
      if (!this.disposed) this.#dropInputsAfter(this.#lastInput);
    }
  }

  #dropInputsAfter(last: Link | null): void {
    let link = last === null ? this.#firstInput : last.nextInput;
    if (last === null) this.#firstInput = null;
    else last.nextInput = null;
    for (; link !== null; link = link.nextInput) link.source.detach(link);
  }

  dispose(): void {
    this.disposed = true;
    this.#dropInputsAfter(null);
  }
}

type Outcome<T> = { readonly value: T } | { readonly error: unknown };

/** What others subscribe to when they read a derived value. */
class DerivedSource extends Source {
  readonly #node: Computation;

  constructor(node: Computation) {
    super();
    this.#node = node;
  }

  override refresh(): void {
    this.#node.refresh();
  }
}

class DerivedNode<T> extends Computation {
  readonly #source = new DerivedSource(this);
  readonly #compute: () => T;
  readonly #equals: Equals<T>;
  #outcome: Outcome<T> | null = null;

  constructor(compute: () => T, equals: Equals<T>) {
    super();
    this.#compute = compute;
    this.#equals = equals;
  }

  read(): T {
    // Refresh first: a reader must not be notified of the change it is about to read.
    this.refresh();
    this.#source.track();
    if (this.#outcome === null) throw new Error("Derived value was disposed before its first read");
    if ("error" in this.#outcome) throw this.#outcome.error;
    return this.#outcome.value;
  }

  protected override onStale(): void {
    this.#source.notify(Freshness.Check);
  }

  protected override execute(): void {
    const previous = this.#outcome;
    let next: Outcome<T>;
    try {
      next = { value: this.#compute() };
    } catch (error) {
      // Kept like a value, so readers are notified again once it recovers.
      next = { error };
    }
    if (previous && "value" in previous && "value" in next && this.#equals(previous.value, next.value)) {
      return;
    }
    this.#outcome = next;
    this.#source.notify(Freshness.Dirty);
  }
}

/** Does something now, and again after anything it read has changed. */
export abstract class Watcher extends Computation implements Task {
  readonly id = nextId++;
  readonly #errorHandler = currentErrorHandler();
  #scope: Scope | null = null;

  protected abstract react(): void;

  /** Created only when the reaction needs it, because most just write one value. */
  get scope(): Scope {
    return (this.#scope ??= new Scope(null));
  }

  /** Runs for the first time and ends with the surrounding scope. */
  start(): void {
    Scope.current?.own(this);
    this.refresh();
  }

  run(): void {
    this.refresh();
  }

  protected override onStale(): void {
    if (!this.disposed) enqueue(this);
  }

  protected override execute(): void {
    this.#scope?.reset();
    const previous = enterOwner(this);
    // It can run again at any time, so what it creates has no fixed order.
    const memory = enterMemory(null);
    const errorHandler = enterErrorHandler(this.#errorHandler);
    try {
      this.react();
    } catch (error) {
      handleError(error);
    } finally {
      enterErrorHandler(errorHandler);
      enterMemory(memory);
      leaveOwner(previous);
    }
  }

  override dispose(): void {
    super.dispose();
    this.#scope?.dispose();
  }

  forget(): void {
    this.#scope?.forget();
  }
}

class FunctionWatcher extends Watcher {
  protected readonly react: () => void;

  constructor(run: () => void) {
    super();
    this.react = run;
  }
}

export function createState<T>(initial: T, equals: Equals<T> = Object.is): State<T> {
  return remember("state", () => {
    const node = new StateNode(initial, equals);
    return Object.assign(() => node.read(), {
      set: (value: T) => node.write(value),
      update: (change: (current: T) => T) => node.write(change(node.peek())),
      is: (value: T) => node.is(value),
    });
  });
}

/** A cached value computed from others. It is computed on first read, not before. */
export function computed<T>(compute: () => T, equals: Equals<T> = Object.is): Live<T> {
  const node = new DerivedNode(compute, equals);
  Scope.current?.own(node);
  return () => node.read();
}

/** Runs now, then again after anything it read has changed. Returns a stop function. */
export function effect(run: () => void): () => void {
  const node = new FunctionWatcher(run);
  node.start();
  return () => node.dispose();
}

/** Reads values without subscribing to them. */
export function untracked<T>(fn: () => T): T {
  const previous = observer;
  observer = null;
  try {
    return fn();
  } finally {
    observer = previous;
  }
}
