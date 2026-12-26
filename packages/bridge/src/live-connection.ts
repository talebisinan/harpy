import { createState, Scope, onCleanup, type Live } from "@harpy/reactive";
import { Backoff } from "./backoff.ts";

export type ConnectionStatus = "connecting" | "open" | "closed";

/** Where to connect to. A function is asked before every attempt, so that it can put a fresh token into the address. */
export type Address = string | (() => string | Promise<string>);

/** What both kinds of connection have in common. */
export interface Connected {
  /** Live, so a view that reads it follows it. "connecting" also while a lost connection is being restored. */
  readonly status: Live<ConnectionStatus>;
  /** Ends the connection for good. In a view, this happens by itself when the view is gone. */
  close(): void;
}

/** What one attempt reports. After `lost` or `ended` it reports nothing more. */
export interface AttemptEvents {
  opened(): void;
  /** Try again, after `wait` milliseconds if the server asked for that. */
  lost(wait?: number): void;
  /** The server does not want another attempt. */
  ended(reason?: Error): void;
}

export interface ConnectionOptions {
  readonly address: Address;
  /** Starts one attempt and returns what stops it. Throws if the address can never work. */
  readonly attempt: (url: URL, events: AttemptEvents) => () => void;
  readonly onOpen: () => void;
  readonly onClose: () => void;
  readonly report: (error: unknown) => void;
}

/** A connection that stayed open for this long was fine, so the next wait is short again. */
const STABLE_MS = 5000;

/** Keeps a connection open until it is closed, whatever it consists of. */
export class LiveConnection implements Connected {
  readonly #options: ConnectionOptions;
  readonly #status = createState<ConnectionStatus>("connecting");
  readonly #backoff = new Backoff();
  #stopAttempt: () => void = () => {};
  #retry: ReturnType<typeof setTimeout> | undefined;
  #openSince: number | null = null;
  #isClosed = false;

  constructor(options: ConnectionOptions) {
    this.#options = options;
    if (Scope.current !== null) onCleanup(() => this.close());
    void this.#connect();
  }

  readonly status = (): ConnectionStatus => this.#status();

  close(): void {
    if (this.#isClosed) return;
    this.#isClosed = true;
    clearTimeout(this.#retry);
    this.#stopAttempt();
    this.#status.set("closed");
  }

  async #connect(): Promise<void> {
    const { address, attempt, report } = this.#options;
    let url: string;
    try {
      // The pause also keeps a view that is only drawn, and gone at once, from connecting.
      url = await (typeof address === "string" ? address : address());
    } catch (error) {
      report(error);
      return this.#tryAgain();
    }
    if (this.#isClosed) return;
    try {
      this.#stopAttempt = attempt(resolve(url), this.#newAttempt());
    } catch (error) {
      this.close();
      report(error);
    }
  }

  #newAttempt(): AttemptEvents {
    let isOver = false;
    /** Ignores what an attempt says after it is over, or after the connection was closed. */
    const whileCurrent = <A extends unknown[]>(act: (...args: A) => void) => (...args: A) => {
      if (!isOver && !this.#isClosed) act(...args);
    };
    return {
      opened: whileCurrent(() => {
        this.#openSince = Date.now();
        this.#status.set("open");
        this.#options.onOpen();
      }),
      lost: whileCurrent((wait?: number) => {
        isOver = true;
        const wasOpen = this.#leaveOpen();
        this.#status.set("connecting");
        this.#tryAgain(wait);
        if (wasOpen) this.#options.onClose();
      }),
      ended: whileCurrent((reason?: Error) => {
        isOver = true;
        const wasOpen = this.#leaveOpen();
        this.close();
        if (reason !== undefined) this.#options.report(reason);
        if (wasOpen) this.#options.onClose();
      }),
    };
  }

  #leaveOpen(): boolean {
    if (this.#openSince === null) return false;
    if (Date.now() - this.#openSince >= STABLE_MS) this.#backoff.reset();
    this.#openSince = null;
    return true;
  }

  #tryAgain(wait = 0): void {
    if (this.#isClosed) return;
    this.#retry = setTimeout(() => void this.#connect(), Math.max(wait, this.#backoff.next()));
  }
}

/** Addresses without a host belong to the server of the page. Background code has the same one, but another path. */
function resolve(url: string): URL {
  const resolved = URL.parse(url, globalThis.location?.origin);
  if (resolved === null) {
    throw new Error(globalThis.location === undefined
      ? `"${url}" needs a host when it is opened on the server, such as in "wss://example.com/live"`
      : `"${url}" is not a valid address`);
  }
  return resolved;
}
