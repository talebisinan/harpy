/** One event as the server sent it. */
export interface StreamEvent {
  readonly type: string;
  readonly data: string;
  readonly lastEventId: string;
}

/** Reads the format of server-sent events. See https://html.spec.whatwg.org/multipage/server-sent-events.html. */
export class EventStreamParser {
  readonly #onEvent: (event: StreamEvent) => void;
  #unread = "";
  #data: string[] = [];
  #type = "";
  /** Counts once the event it came with is complete. */
  #nextId: string;
  #lastEventId: string;
  #retry: number | undefined;

  constructor(onEvent: (event: StreamEvent) => void, lastEventId = "") {
    this.#onEvent = onEvent;
    this.#nextId = lastEventId;
    this.#lastEventId = lastEventId;
  }

  get lastEventId(): string {
    return this.#lastEventId;
  }

  /** How long the server wants pages to wait before they connect again, in milliseconds. */
  get retry(): number | undefined {
    return this.#retry;
  }

  read(text: string): void {
    const unread = this.#unread + text;
    let start = 0;
    for (const end of unread.matchAll(/\r\n|\n|\r/g)) {
      // The rest of this line end may still be on its way.
      if (end[0] === "\r" && end.index === unread.length - 1) break;
      this.#readLine(unread.slice(start, end.index));
      start = end.index + end[0].length;
    }
    this.#unread = unread.slice(start);
  }

  #readLine(line: string): void {
    if (line === "") return this.#finishEvent();
    const [, field, value = ""] = /^([^:]*)(?:: ?(.*))?$/s.exec(line)!;
    switch (field) {
      case "data":
        this.#data.push(value);
        return;
      case "event":
        this.#type = value;
        return;
      case "id":
        if (!value.includes("\0")) this.#nextId = value;
        return;
      case "retry":
        if (/^\d+$/.test(value)) this.#retry = Number(value);
    }
  }

  #finishEvent(): void {
    this.#lastEventId = this.#nextId;
    const [type, data] = [this.#type || "message", this.#data];
    this.#type = "";
    this.#data = [];
    if (data.length > 0) this.#onEvent({ type, data: data.join("\n"), lastEventId: this.#lastEventId });
  }
}
