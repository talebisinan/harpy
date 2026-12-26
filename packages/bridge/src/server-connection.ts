import type { PageMessage } from "@harpy/protocol";
import { Backoff } from "./backoff.ts";
import { decodeForPage, type FromPage, type Greeting } from "./frames.ts";
import { Inbox, Outbox } from "./outbox.ts";
import type { Connection, ConnectionEvents } from "./feature-page.ts";

/** Keeps a line to the server open and continues where it left off after a drop. */
export function connectServer(events: ConnectionEvents): Connection {
  return new ServerConnection(events);
}

class ServerConnection implements Connection {
  readonly #events: ConnectionEvents;
  readonly #outbox = new Outbox<PageMessage>();
  readonly #inbox = new Inbox();
  #socket: WebSocket | null = null;
  #session: string | null = null;
  #user: string | null = null;
  #ready = false;
  readonly #backoff = new Backoff();

  constructor(events: ConnectionEvents) {
    this.#events = events;
    this.#open();
  }

  get isSignedIn(): boolean {
    return this.#user !== null;
  }

  send(message: PageMessage): void {
    const frame = this.#outbox.add(message);
    if (this.#ready) this.#transmit(frame);
  }

  #open(): void {
    const url = new URL("/harpy/connect", location.href);
    url.protocol = url.protocol.replace("http", "ws");
    const socket = new WebSocket(url);
    socket.binaryType = "arraybuffer";
    socket.onopen = () =>
      socket.send(JSON.stringify({ session: this.#session, received: this.#inbox.received }));
    socket.onmessage = ({ data }) => this.#receive(data as string | ArrayBuffer);
    socket.onclose = () => {
      this.#ready = false;
      this.#events.setOnline(false);
      setTimeout(() => this.#open(), this.#backoff.next());
    };
    this.#socket = socket;
  }

  #receive(data: string | ArrayBuffer): void {
    const frame = decodeForPage(data);
    if ("session" in frame) return this.#greet(frame);
    if ("confirmed" in frame) return this.#outbox.confirm(frame.confirmed);
    if (!this.#inbox.accept(frame.number)) return;
    this.#transmit({ confirmed: frame.number });
    this.#events.receive(frame.message);
  }

  #greet(greeting: Greeting): void {
    // What the page shows and still wants to send belongs to somebody else now.
    if (this.#session !== null && this.#user !== greeting.user) return this.#events.reload();
    this.#user = greeting.user;
    const continues = this.#session === null || !greeting.fresh;
    this.#session = greeting.session;
    this.#backoff.reset();
    this.#ready = true;
    this.#events.setOnline(true);
    if (continues) {
      if (!greeting.fresh) this.#outbox.confirm(greeting.received);
      for (const frame of this.#outbox.pending()) this.#transmit(frame);
    } else {
      this.#outbox.clear();
      this.#inbox.clear();
      this.#events.restart();
    }
  }

  #transmit(frame: FromPage): void {
    this.#socket?.send(JSON.stringify(frame));
  }
}
