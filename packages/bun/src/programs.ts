import { acceptSocket, type Accepted, type FeatureStore, type User } from "@harpy/bridge/host";
import type { Sender } from "@harpy/protocol";
import type { Server, ServerWebSocket } from "bun";
import { AgentHost, type AskPeople } from "./agent-host.ts";
import { isOwnPath, NOT_FOR_APPS } from "./feature-files.ts";
import { isNotFromOtherSite } from "./origins.ts";
import type { Attached, Handlers } from "./serve.ts";

/** Tells a program that the server ends the connection, and that it may come back. */
const GOING_AWAY = 1001;
/** Tells a program that it may not stay. */
const NOT_ALLOWED = 1008;

interface ProgramOptions {
  readonly features: FeatureStore;
  readonly identify: (request: Request) => Promise<User | null>;
  readonly askPeople: AskPeople;
  readonly hostname: string;
  readonly onError: (error: unknown) => void;
}

/** The programs that are connected to features by WebSocket. They have the rights of agents, whatever they are. */
export class Programs {
  readonly #options: ProgramOptions;
  readonly #features: ReadonlyMap<string, string>;
  readonly #connected = new Set<Program>();
  #isClosed = false;

  constructor(options: ProgramOptions) {
    this.#options = options;
    this.#features = options.features.accepting();
    const wrong = this.paths.find(isOwnPath);
    if (wrong !== undefined) throw new Error(`No feature can accept WebSockets at ${wrong}: ${NOT_FOR_APPS}`);
  }

  get paths(): readonly string[] {
    return [...this.#features.keys()];
  }

  /** Requests for anything but a WebSocket go to `serveOther`, so a page can have the same path. */
  routesOr(serveOther: Handlers["fetch"]): Handlers["routes"] {
    return Object.fromEntries([...this.#features].map(([path, feature]) => [path, (request, server) =>
      request.headers.get("upgrade")?.toLowerCase() === "websocket" ? this.#accept(feature, request, server) : serveOther(request)]));
  }

  async #accept(feature: string, request: Request, server: Server<Attached>): Promise<Response | undefined> {
    const { features, identify, hostname } = this.#options;
    if (!isNotFromOtherSite(hostname, request)) return new Response("Not for other websites", { status: 403 });
    const opening = new Request(request.url, { headers: request.headers });
    const user = await identify(opening);
    if (!features.mayConnect(feature, user)) {
      return user === null
        ? new Response("Sign in first", { status: 401, headers: { "www-authenticate": "Bearer" } })
        : new Response("Not allowed", { status: 403 });
    }
    const running = await features.open(feature, user);
    // The code changed while the program was signing in. It finds the new one when it tries again.
    if (this.#isClosed) return new Response("Try again", { status: 503 });
    const program = new Program(this.#options, running, opening, user, this.#connected);
    if (server.upgrade(request, { data: { request: opening, user, session: null, socket: null, program } })) return undefined;
    return new Response("Expected a WebSocket", { status: 400 });
  }

  /** Sends programs away that lost the right to be here. */
  checkUsers(): void {
    for (const program of this.#connected) void program.checkUser();
  }

  closeAll(): void {
    this.#isClosed = true;
    for (const program of this.#connected) program.close(GOING_AWAY);
  }
}

/** One connected program. */
export class Program {
  readonly #options: ProgramOptions;
  readonly #feature: Awaited<ReturnType<FeatureStore["open"]>>;
  readonly #request: Request;
  readonly #connected: Set<Program>;
  readonly #host: AgentHost;
  #user: User | null;
  #webSocket: ServerWebSocket<Attached> | null = null;
  #accepted: Accepted | null = null;

  constructor(options: ProgramOptions, feature: Awaited<ReturnType<FeatureStore["open"]>>, request: Request, user: User | null, connected: Set<Program>) {
    this.#options = options;
    this.#feature = feature;
    this.#request = request;
    this.#user = user;
    this.#connected = connected;
    this.#host = new AgentHost(options.features, user, asked => options.askPeople(this.#user, asked), options.onError);
  }

  open(webSocket: ServerWebSocket<Attached>): void {
    webSocket.binaryType = "arraybuffer";
    this.#webSocket = webSocket;
    this.#connected.add(this);
    const url = new URL(this.#request.url);
    this.#accepted = acceptSocket(this.#feature, {
      url,
      user: () => this.#user,
      line: { send: data => void webSocket.send(data), close: () => webSocket.close() },
      send: (target, name, ...[payload]) => {
        const sender: Sender = { kind: "agent", name: `Program at ${url.pathname}`, user: this.#user };
        return this.#host.deliver(target.name, sender, [{ name, payload }]);
      },
      report: this.#options.onError,
    });
  }

  receive(data: unknown): void {
    this.#accepted?.receive(data);
  }

  closed(): void {
    this.#connected.delete(this);
    this.#accepted?.closed();
  }

  close(code: number): void {
    this.#webSocket?.close(code);
    this.closed();
  }

  /** Asks again who the program works for. */
  async checkUser(): Promise<void> {
    const { features, identify, onError } = this.#options;
    try {
      const user = await identify(this.#request);
      if (user?.id !== this.#user?.id || !features.mayConnect(this.#feature.name, user)) return this.close(NOT_ALLOWED);
      this.#user = user;
      if (user !== null) this.#host.updateUser(user);
    } catch (error) {
      onError(error);
      this.close(GOING_AWAY);
    }
  }
}
