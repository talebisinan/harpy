export interface Task {
  /** Creation order. Parents are created first, so they also run first. */
  readonly id: number;
  run(): void;
}

const MAX_PASSES = 100;

let tasks: Task[] = [];
let settledCallbacks: (() => void)[] = [];
let reportError = (error: unknown): void => {
  throw error;
};
let scheduled = false;
let applying = false;

function schedule(): void {
  if (scheduled || applying) return;
  scheduled = true;
  queueMicrotask(() => {
    if (!scheduled) return;
    try {
      applyUpdates();
    } catch (error) {
      reportError(error);
    }
  });
}

/** Decides what happens to errors from watchers that run on their own, with no caller to throw to. */
export function onUpdateError(report: (error: unknown) => void): void {
  reportError = report;
}

/** Reports an error that was already dealt with. Later, so that it cannot stop what is running now. */
export function reportHandledError(error: unknown): void {
  queueMicrotask(() => reportError(error));
}

export function enqueue(task: Task): void {
  tasks.push(task);
  schedule();
}

/** Runs `callback` once, after all pending watchers have settled. */
export function onSettled(callback: () => void): void {
  settledCallbacks.push(callback);
  schedule();
}

/**
 * Runs pending watchers now instead of in the next microtask.
 * One failing effect does not stop the others; failures are thrown at the end.
 */
export function applyUpdates(): void {
  if (applying) return;
  applying = true;
  scheduled = false;
  const errors: unknown[] = [];
  const attempt = (fn: () => void) => {
    try {
      fn();
    } catch (error) {
      errors.push(error);
    }
  };

  try {
    for (let pass = 0; tasks.length > 0 || settledCallbacks.length > 0; pass++) {
      if (pass === MAX_PASSES) {
        tasks = [];
        errors.push(new Error("Watchers keep triggering each other and never settle"));
      }
      if (tasks.length > 0) {
        const batch = tasks.sort((a, b) => a.id - b.id);
        tasks = [];
        for (const task of batch) attempt(() => task.run());
      } else {
        const callbacks = settledCallbacks;
        settledCallbacks = [];
        for (const callback of callbacks) attempt(callback);
        if (pass >= MAX_PASSES) break;
      }
    }
  } finally {
    applying = false;
  }

  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, "Several watchers failed");
}
