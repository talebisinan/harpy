import {
  FeatureHost,
  encodeForPage,
  Inbox,
  Outbox,
  type FeatureStore,
  type FromPage,
  type FromServer,
  type User,
} from "@harpy/bridge/host";
import type { Answer, ApprovalRequest, HostMessage } from "@harpy/protocol";

export interface Socket {
  send(data: string | Uint8Array<ArrayBuffer>): unknown;
  close(): void;
}

/** A page that stays away while this much piles up has to start again. */
const MAX_UNCONFIRMED = 10_000;

/** One open page on the server. It outlives short connection drops. */
export class Session {
  readonly id = crypto.randomUUID();
  readonly #outbox = new Outbox<HostMessage>();
  readonly #inbox = new Inbox();
  readonly #host: FeatureHost;
  readonly #end: () => void;
  #socket: Socket | null = null;
  #expiry: ReturnType<typeof setTimeout> | undefined;

  constructor(features: FeatureStore, user: User | null, report: (error: unknown) => void, onEnd: () => void) {
    this.#end = onEnd;
    this.#host = new FeatureHost(features, message => this.#post(message), error => {
      report(error);
      // The page is told that something failed, but not what: details stay on the server.
      this.#post({ kind: "failed", reason: "A server feature failed. See the server log" });
    }, { user });
  }

  /** Who signed in at the page. It stays the same person for the whole session. */
  get user(): User | null {
    return this.#host.user;
  }

  updateUser(user: User): void {
    this.#host.updateUser(user);
  }

  /** Continues over `socket`. `received` is the last frame the page got, or null for a new page. */
  attach(socket: Socket, received: number | null): void {
    clearTimeout(this.#expiry);
    this.#socket?.close();
    this.#socket = socket;
    if (received === null) this.#transmit({ session: this.id, user: this.#userId, fresh: true });
    else {
      this.#outbox.confirm(received);
      this.#transmit({ session: this.id, user: this.#userId, fresh: false, received: this.#inbox.received });
    }
    for (const frame of this.#outbox.pending()) this.#transmit(frame);
  }

  detach(socket: Socket, keepFor: number): void {
    // An old socket can close after a new one has already taken over.
    if (socket !== this.#socket) return;
    this.#socket = null;
    this.#expiry = setTimeout(() => this.dispose(), keepFor);
  }

  receive(frame: FromPage): void {
    if ("confirmed" in frame) return this.#outbox.confirm(frame.confirmed);
    if (!this.#inbox.accept(frame.number)) return;
    this.#transmit({ confirmed: frame.number });
    this.#host.receive(frame.message);
  }

  /** Whether a person is there who sees this feature. */
  isShowing(feature: string): boolean {
    return this.#socket !== null && this.#host.shows(feature);
  }

  ask(request: ApprovalRequest, signal: AbortSignal): Promise<Answer> {
    return this.#host.ask(request, signal);
  }

  dispose({ keepsSocket = false } = {}): void {
    clearTimeout(this.#expiry);
    this.#end();
    this.#host.dispose();
    if (!keepsSocket) this.#socket?.close();
    this.#socket = null;
  }

  get #userId(): string | null {
    return this.user?.id ?? null;
  }

  #post(message: HostMessage): void {
    const frame = this.#outbox.add(message);
    if (this.#outbox.size > MAX_UNCONFIRMED) this.dispose();
    else this.#transmit(frame);
  }

  #transmit(frame: FromServer): void {
    this.#socket?.send(encodeForPage(frame));
  }
}
