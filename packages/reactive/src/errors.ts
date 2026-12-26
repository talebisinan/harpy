export interface ErrorHandler {
  (error: unknown): void;
  /** Hears of the errors that a handler further in took care of. */
  readonly onCaught?: ((error: unknown) => void) | undefined;
}

let current: ErrorHandler | null = null;

/** Who gets the errors of whatever is created now. Null when they go to the caller. */
export function currentErrorHandler(): ErrorHandler | null {
  return current;
}

/** Uses `handler` from now on, until it is called with the result. */
export function enterErrorHandler(handler: ErrorHandler | null): ErrorHandler | null {
  const previous = current;
  current = handler;
  return previous;
}

/** Runs `run`, whose watchers keep giving their errors to `handler` later on. */
export function withErrorHandler<T>(handler: ErrorHandler | null, run: () => T): T {
  const previous = enterErrorHandler(handler);
  try {
    return run();
  } finally {
    enterErrorHandler(previous);
  }
}

/** Gives a caught error to the current handler, or throws it again when there is none. */
export function handleError(error: unknown): void {
  if (current === null) throw error;
  current(error);
}
