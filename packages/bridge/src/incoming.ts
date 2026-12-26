import { check, Refused, type Schema } from "./messages.ts";

/** What it returns does not matter, so that it can be as short as `(data, { send }) => send("add", data)`. */
type Callback<A extends unknown[]> = (...args: A) => unknown;

/** What to do when something happens on a connection. `Tools` is the last argument of each callback. */
export interface ConnectionHandlers<T, Tools> {
  /** What the data looks like. Data that does not fit is reported and dropped. */
  readonly schema?: Schema<T>;
  /** Runs for every message. JSON arrives as the value it describes, and any other text as it is. */
  readonly onMessage?: Callback<[data: T, tools: Tools]>;
  /** Runs each time the connection is there, also after it was lost. */
  readonly onOpen?: Callback<[tools: Tools]>;
  /** Runs each time an open connection is lost, but not when your own code closes it. */
  readonly onClose?: Callback<[tools: Tools]>;
}

/** Everything about a connection, or only what to do with its messages. */
export type HandledBy<T, Tools> = Callback<[data: T, tools: Tools]> | ConnectionHandlers<T, Tools>;

/** Calls the handlers of one connection. An error in one of them is reported and ends nothing. */
export class Incoming<Tools> {
  readonly #handlers: ConnectionHandlers<any, Tools>;
  readonly #report: (error: unknown) => void;

  constructor(handledBy: HandledBy<any, Tools>, report: (error: unknown) => void) {
    this.#handlers = typeof handledBy === "function" ? { onMessage: handledBy } : handledBy;
    this.#report = report;
  }

  receive(data: unknown, tools: Tools): void {
    const { schema, onMessage } = this.#handlers;
    void this.#attempt(() => {
      const value = typeof data === "string" ? parse(data) : data;
      return onMessage?.(schema === undefined ? value : checkIncoming(schema, value), tools);
    });
  }

  opened(tools: Tools): void {
    void this.#attempt(() => this.#handlers.onOpen?.(tools));
  }

  closed(tools: Tools): void {
    void this.#attempt(() => this.#handlers.onClose?.(tools));
  }

  async #attempt(run: () => unknown): Promise<void> {
    try {
      await run();
    } catch (error) {
      this.#report(error);
    }
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function checkIncoming<T>(schema: Schema<T>, value: unknown): T {
  try {
    return check(schema, value);
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    const fields = Object.keys(error.fieldErrors ?? {}).join(", ");
    throw new Error(`Dropped a message that does not fit its schema${fields && ` (${fields})`}: ${error.message}`);
  }
}
