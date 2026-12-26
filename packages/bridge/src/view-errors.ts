import type { ErrorRecord } from "@harpy/protocol";
import { withErrorHandler, type ErrorHandler } from "@harpy/reactive";

const LONGEST_ERROR = 1_000;
const LONGEST_STACK = 4_000;

/** What an error itself does not say about where it happened. */
type ErrorAbout = Pick<ErrorRecord, "during" | "isCaught" | "error" | "stack">;

/**
 * Notes down what goes wrong in the views of one feature on one page, while an app is being debugged.
 * It only listens: every error goes on to where it would go without it.
 */
export class ViewErrors {
  readonly #note: (about: ErrorAbout) => void;
  /** Passed on from one part to the next around it until somebody catches them, so the same one can come by again. */
  readonly #justNoted = new Set<unknown>();
  #isStarting = false;

  constructor(note: (about: ErrorAbout) => void) {
    this.#note = note;
  }

  /** Creates a view, and listens to it from then on. */
  watchView<T>(create: () => T): T {
    const onError: ErrorHandler = error => {
      this.#add(error, this.#isStarting ? "start" : "update", false);
      throw error;
    };
    const onCaught = (error: unknown) => this.#add(error, "update", true);
    this.#isStarting = true;
    try {
      return withErrorHandler(Object.assign(onError, { onCaught }), create);
    } finally {
      this.#isStarting = false;
    }
  }

  /** Returns what the handler does, like a view. */
  watchHandler(handle: () => unknown): unknown {
    const failed = (error: unknown): never => {
      this.#add(error, "event", false);
      throw error;
    };
    try {
      const running = handle();
      return running instanceof Promise ? running.catch(failed) : running;
    } catch (error) {
      return failed(error);
    }
  }

  failedToStart(error: unknown): void {
    this.#add(error, "start", false);
  }

  #add(error: unknown, during: ErrorAbout["during"], isCaught: boolean): void {
    if (this.#justNoted.has(error)) return;
    if (this.#justNoted.size === 0) queueMicrotask(() => this.#justNoted.clear());
    this.#justNoted.add(error);
    const text = String(error).slice(0, LONGEST_ERROR);
    this.#note({ during, isCaught, error: text, stack: stackOf(error, text)?.slice(0, LONGEST_STACK) ?? null });
  }
}

/** Starts with what went wrong. Chrome writes that into the stack itself, Firefox and Safari do not. */
function stackOf(error: unknown, text: string): string | null {
  if (!(error instanceof Error) || error.stack === undefined) return null;
  return error.stack.startsWith(text) ? error.stack : `${text}\n${error.stack}`;
}
