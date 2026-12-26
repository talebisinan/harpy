import { FeatureStore, JournalKeeper, Recorder, type ReloadMemory, type RememberedStates, type User } from "@harpy/bridge/host";
import type { Answer, ApprovalRequest } from "@harpy/protocol";
import { onUpdateError } from "@harpy/reactive";
import type { Server, ServerWebSocket, WebSocketHandler } from "bun";
import type { AskPeople } from "./agent-host.ts";
import { serveAgents } from "./agents.ts";
import { Assets } from "./assets.ts";
import type { App, BrowserFiles } from "./build.ts";
import { Pages } from "./first-screens.ts";
import { isFor, isFromOwnPage } from "./origins.ts";
import { PostgresJournal } from "./postgres-journal.ts";
import { Programs, type Program } from "./programs.ts";
import { Session, type Socket } from "./session.ts";
import { linkStyles } from "./styles.ts";
import { readFrame, readHello } from "./validate.ts";

export interface ServeOptions {
  /**
   * The app's folder. It has an `index.html` that loads `/harpy/page.js`, features in `*.feature.tsx` files,
   * and a `main.ts` or `main.tsx` to mount them, unless `index.html` names them all with `data-harpy-feature`.
   */
  readonly directory: string;
  readonly port?: number;
  /**
   * The address of a PostgreSQL database that keeps the states of the server features. Several
   * servers with the same one act as one, and a restart loses nothing. Harpy creates its own tables.
   */
  readonly database?: string;
  /**
   * Says who sent a request, for example from its session cookie or, for agents, its
   * `Authorization` header. Null is a visitor. With this, server features are only for
   * people who signed in, unless their `authorize` says otherwise.
   */
  readonly authenticate?: (request: Request) => User | null | Promise<User | null>;
  /** The app's own routes, such as one to sign in, by path. They come before the pages of features. */
  readonly routes?: Readonly<Record<string, (request: Request) => Response | Promise<Response>>>;
  /** Only this machine by default. */
  readonly hostname?: string;
  readonly timeouts?: Partial<Timeouts>;
  /**
   * Adds a view to the page that lists the messages of all features and what they changed. It shows whole
   * states, also what the page itself does not, so it works only while the server listens on `localhost`.
   * There by default with `bun --hot`.
   */
  readonly debug?: boolean;
  readonly onError?: (error: unknown) => void;
}

/** All in milliseconds. */
export interface Timeouts {
  /** How long a page may be disconnected before its state is dropped. */
  readonly disconnect: number;
  /** How long a user's private state stays in memory after its last use. After that it is loaded again. */
  readonly idle: number;
  /** How soon to ask `authenticate` again who is behind an open page, so that signing out and lost rights take effect. */
  readonly signIn: number;
}

export const DEFAULT_ADDRESS = { port: 3000, hostname: "localhost" };
const TIMEOUTS: Timeouts = { disconnect: 30_000, idle: 300_000, signIn: 60_000 };
const MAX_MESSAGE_BYTES = 1024 * 1024;

export interface Attached {
  /** What the page sent to open the connection, with its cookies. */
  readonly request: Request;
  user: User | null;
  session: Session | null;
  socket: Socket | null;
  /** Set if this is no page, but another program that connected to a feature. */
  readonly program?: Program;
}

/** What Bun.serve needs besides the address. */
export interface Handlers {
  readonly routes: Record<string, (request: Request, server: Server<Attached>) => Response | undefined | Promise<Response | undefined>>;
  readonly fetch: (request: Request) => Response | Promise<Response>;
  readonly websocket: WebSocketHandler<Attached>;
}

/** Starts everything that a page or an agent of the app can reach. */
export async function listen(options: ServeOptions, app: BrowserFiles & Pick<App, "serverFeatures">): Promise<Server<Attached>> {
  const running = await startServer(options, app.serverFeatures);
  const { port, hostname } = { ...DEFAULT_ADDRESS, ...options };
  return Bun.serve<Attached>({ port, hostname, ...running.handlersFor(app) });
}

/** The server features of an app, and the people and agents who use them. */
export interface RunningServer {
  /** Serves this code to pages. During development, `extendPage` can add to the HTML. */
  handlersFor(app: BrowserFiles, extendPage?: (html: string) => string): Handlers;
  /** Answers for the pages and the code alone, which is all that an app without server features needs. */
  answerFor(app: BrowserFiles): (request: Request) => Response | Promise<Response>;
  remember(): RememberedStates;
  /** Ends everything but the connections to open pages, and returns those. */
  stop(): readonly ServerWebSocket<Attached>[];
  /** Goes on with pages that belonged to a server which was stopped. Their server features start again. */
  takeOver(webSockets: readonly ServerWebSocket<Attached>[]): Promise<void>;
}

/** Starts the server features. Agents connect to `/mcp`. */
export async function startServer({
  hostname = DEFAULT_ADDRESS.hostname,
  database,
  authenticate,
  routes = {},
  timeouts = {},
  debug = false,
  onError = console.error,
}: ServeOptions, serverFeatures: App["serverFeatures"], memory?: ReloadMemory): Promise<RunningServer> {
  if (debug && hostname !== DEFAULT_ADDRESS.hostname) throw new Error("`debug` shows whole states, so it works only with the hostname `localhost`");
  const { disconnect, idle, signIn } = { ...TIMEOUTS, ...timeouts };
  const journal = database === undefined ? null : await PostgresJournal.connect(database);
  const keeper = journal === null ? undefined : new JournalKeeper(journal, onError);
  // One for everybody, so all pages and agents share the state of a server feature.
  const features = new FeatureStore(serverFeatures, {
    requiresSignIn: authenticate !== undefined,
    keepStateFor: idle,
    onError,
    recorder: debug ? new Recorder("server") : undefined,
    memory,
    ...(keeper && { keeper }),
  });
  const identify = async (request: Request) => (await authenticate?.(request)) ?? null;
  const sessions = new Map<string, Session>();
  onUpdateError(onError);

  const createSession = (user: User | null): Session => {
    const session: Session = new Session(features, user, onError, () => sessions.delete(session.id));
    sessions.set(session.id, session);
    return session;
  };

  const greet = (webSocket: ServerWebSocket<Attached>, text: string): void => {
    const { session: id, received } = readHello(text);
    const { user, request } = webSocket.data;
    const found = id === null ? undefined : sessions.get(id);
    const known = found !== undefined && isSame(found.user, user) ? found : undefined;
    const session = known ?? createSession(user);
    const socket: Socket = { send: data => webSocket.send(data), close: () => webSocket.close() };
    webSocket.data = { request, user, session, socket };
    session.attach(socket, known === undefined ? null : received);
    if (known !== undefined && user !== null) known.updateUser(user);
  };

  const openSockets = new Set<ServerWebSocket<Attached>>();
  /** A page whose user changed has to connect again, with the cookies it has by then. */
  const checkUser = async (webSocket: ServerWebSocket<Attached>): Promise<void> => {
    const { request, user: before } = webSocket.data;
    try {
      const user = await identify(request);
      if (!isSame(before, user)) return webSocket.close();
      webSocket.data.user = user;
      if (user !== null) webSocket.data.session?.updateUser(user);
    } catch (error) {
      onError(error);
      webSocket.close();
    }
  };
  const checking = authenticate === undefined
    ? undefined
    : setInterval(() => {
      openSockets.forEach(webSocket => void checkUser(webSocket));
      programs.checkUsers();
    }, signIn);
  checking?.unref();

  const askPeople: AskPeople = (user, request) => {
    // Nobody can say yes for somebody else, and visitors are not known to be the same.
    const canAnswer = (session: Session) => authenticate === undefined || (user !== null && isSame(session.user, user));
    return askAnyone([...sessions.values()].filter(session => session.isShowing(request.feature) && canAnswer(session)), request);
  };
  const agents = serveAgents(features, askPeople, onError);
  const programs = new Programs({ features, identify, askPeople, hostname, onError });
  const taken = programs.paths.find(path => Object.hasOwn(routes, path));
  if (taken !== undefined) throw new Error(`${taken} is one of the \`routes\`, so no feature can accept WebSockets there`);

  const isForUs = (request: Request) => isFor(hostname, request);
  const refuse = (reason: string) => new Response(reason, { status: 403 });

  const servePage = (pages: Pages, html: string) => async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const status = pages.statusOf(url.pathname);
    if (status === null || (request.method !== "GET" && request.method !== "HEAD")) return new Response("Not found", { status: 404 });
    const user = isForUs(request) ? await identify(request).catch(error => (onError(error), null)) : null;
    return new Response(await pages.fill(html, { url, user }), {
      status,
      // Nobody else should find a personal page in the browser's storage.
      headers: { "content-type": "text/html;charset=utf-8", "cache-control": user === null ? "no-cache" : "no-store" },
    });
  };

  const handlersOf = (assets: Assets, fetch: Handlers["fetch"]): Handlers => ({
    routes: {
      ...programs.routesOr(fetch),
      ...routes,
      ...assets.routes,
      "/harpy/connect": async (request: Request, server: Server<Attached>) => {
        if (!isFromOwnPage(hostname, request)) return refuse("Wrong origin");
        const opening = new Request(request.url, { headers: request.headers });
        const user = await identify(opening);
        if (server.upgrade(request, { data: { request: opening, user, session: null, socket: null } })) return undefined;
        return new Response("Expected a WebSocket", { status: 400 });
      },
      "/mcp": async (request: Request, server: Server<Attached>) => {
        // Only browsers send an origin, and agents in a browser use the tools on the page instead.
        if (!isForUs(request) || request.headers.has("origin")) return refuse("Not for websites");
        const user = await identify(request);
        if (user === null && !features.names.some(feature => features.isAllowed(feature, null))) {
          return new Response("Sign in first", { status: 401, headers: { "www-authenticate": "Bearer" } });
        }
        // An answer can take as long as a person needs to decide.
        server.timeout(request, 0);
        return agents.fetch(request, user);
      },
    },
    fetch,
    websocket: {
      maxPayloadLength: MAX_MESSAGE_BYTES,
      message(webSocket, message) {
        if (webSocket.data.program !== undefined) return webSocket.data.program.receive(message);
        try {
          const { session } = webSocket.data;
          if (session === null) greet(webSocket, String(message));
          else session.receive(readFrame(String(message)));
        } catch (error) {
          onError(error);
          webSocket.data.session?.dispose();
          webSocket.close();
        }
      },
      open: webSocket => void (webSocket.data.program === undefined ? openSockets.add(webSocket) : webSocket.data.program.open(webSocket)),
      close(webSocket) {
        webSocket.data.program?.closed();
        openSockets.delete(webSocket);
        const { session, socket } = webSocket.data;
        if (session !== null && socket !== null) session.detach(socket, disconnect);
      },
    },
  });

  const pagesAndCodeOf = (app: BrowserFiles, extendPage: (html: string) => string) => {
    const assets = Assets.of(app);
    const html = assets.withVersions(extendPage(app.pageStyles === null ? app.html : linkStyles(app.html)));
    return { assets, page: servePage(new Pages(app.features, features, onError), html) };
  };

  return {
    handlersFor(app, extendPage = html => html) {
      const { assets, page } = pagesAndCodeOf(app, extendPage);
      return handlersOf(assets, page);
    },
    answerFor(app) {
      const { assets, page } = pagesAndCodeOf(app, html => html);
      return request => assets.routes[new URL(request.url).pathname]?.(request) ?? page(request);
    },
    remember: () => memory?.remember() ?? {},
    stop() {
      clearInterval(checking);
      for (const session of sessions.values()) session.dispose({ keepsSocket: true });
      programs.closeAll();
      features.disconnect();
      keeper?.close();
      journal?.close().catch(onError);
      return [...openSockets];
    },
    async takeOver(webSockets) {
      await Promise.all(webSockets.map(async webSocket => {
        const { request, socket } = webSocket.data;
        // It had not said yet which session it wants.
        if (socket === null) return void openSockets.add(webSocket);
        const user = await identify(request);
        if (webSocket.readyState !== WebSocket.OPEN) return;
        const session = createSession(user);
        webSocket.data = { request, user, session, socket };
        openSockets.add(webSocket);
        session.attach(socket, null);
      }));
    },
  };
}

function isSame(a: User | null, b: User | null): boolean {
  return a?.id === b?.id;
}

/** Shows the request on every page given. The first person to answer decides. */
async function askAnyone(sessions: readonly Session[], request: ApprovalRequest): Promise<Answer> {
  const decided = new AbortController();
  const answers = sessions.map(async session => {
    const answer = await session.ask(request, decided.signal);
    if (answer === "unanswered") throw new Error(answer);
    return answer;
  });
  try {
    return await Promise.any(answers);
  } catch {
    return "unanswered";
  } finally {
    decided.abort();
  }
}
