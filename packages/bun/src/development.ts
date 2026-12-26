import { ReloadMemory, type RememberedStates } from "@harpy/bridge/host";
import type { Server } from "bun";
import { dirname } from "node:path";
import { Assets } from "./assets.ts";
import { buildApp, type App } from "./build.ts";
import { FileWatcher } from "./file-watcher.ts";
import { isFromOwnPage } from "./origins.ts";
import type { PageStatus } from "./reload-client.ts";
import { DEFAULT_ADDRESS, startServer, type Attached, type Handlers, type RunningServer, type ServeOptions } from "./serve.ts";
import { isUnwatched, runAgain, watchSignal } from "./server-code.ts";
import { addToHead } from "./styles.ts";

/** Whether the app was started with `bun --hot`, which runs changed server code again in the same process. */
export const isDevelopment: boolean = process.execArgv.includes("--hot");

const CLIENT_PATH = "/harpy/reload.js";
const STATUS_PATH = "/harpy/reload";
const TOPIC = "harpy-reload";
/** Marks the connections of pages that only want to know about new code. */
const FOLLOWER = { request: new Request("http://localhost"), user: null, session: null, socket: null, followsCode: true };
/** By a field, because connections outlive this module. */
const isFollower = ({ data }: { readonly data: Attached }): boolean => "followsCode" in data;
/** What there is to see as long as the app could never be built. */
const NO_APP: Handlers = {
  routes: {
    "/*": () => new Response(addToHead("<!doctype html><title>Problem</title>", clientTag("")), { headers: { "content-type": "text/html;charset=utf-8" } }),
  },
  fetch: () => new Response("Not found", { status: 404 }),
  websocket: { message() {} },
};

/** What the next run of the server code continues with. */
interface Handover {
  readonly server: Server<Attached>;
  readonly running: RunningServer | null;
  readonly states: RememberedStates;
  readonly version: string | null;
  /** The script that pages follow the code with. */
  readonly client: string;
}

/** By folder. The global object is all that stays when Bun runs the code again. */
const earlier: Map<string, () => Handover> =
  ((globalThis as Record<symbol, any>)[Symbol.for("harpy.development")] ??= new Map());

/**
 * Serves an app while its code changes. Changes of code for the browser arrive through a file watcher,
 * and changes of code for the server because Bun runs all of it again, up to a new `start`.
 */
export class DevelopmentServer {
  readonly #options: ServeOptions;
  readonly #client: string;
  readonly #watcher: FileWatcher;
  #server: Server<Attached> | null;
  #running: RunningServer | null;
  /** States of features that have not started again yet. */
  #states: RememberedStates;
  /** What the running server features came from. */
  #features: App["serverFeatures"] | null = null;
  #status: PageStatus;
  #isOver = false;
  #updating: Promise<void> | null = null;
  #isOutdated = false;

  static async start(given: ServeOptions): Promise<Server<Attached>> {
    const { hostname } = { ...DEFAULT_ADDRESS, ...given };
    const options = { debug: hostname === DEFAULT_ADDRESS.hostname, ...given };
    const before = earlier.get(options.directory)?.();
    const own = new DevelopmentServer(options, before?.client ?? (await bundleClient()), before);
    earlier.set(options.directory, () => own.#handOver());
    await watchSignal();
    await own.#update();
    return own.#server!;
  }

  private constructor(options: ServeOptions, client: string, before: Handover | undefined) {
    this.#options = options;
    this.#client = client;
    this.#server = before?.server ?? null;
    this.#running = before?.running ?? null;
    this.#states = before?.states ?? {};
    this.#status = { version: before?.version ?? null, styles: null, problem: null };
    this.#watcher = new FileWatcher(options.directory, paths => void this.#follow(paths));
  }

  #handOver(): Handover {
    this.#isOver = true;
    this.#watcher.close();
    return { server: this.#server!, running: this.#running, states: this.#states, version: this.#status.version, client: this.#client };
  }

  /** Code that runs on the server leads to a new `start`, and any other to a new build. */
  async #follow(paths: readonly string[]): Promise<void> {
    const couldNotLoad = this.#status.problem !== null && paths.some(path => path.endsWith(".tsx"));
    await (couldNotLoad || paths.some(isUnwatched) ? runAgain() : this.#update());
  }

  /** Builds the app again. Changes that arrive meanwhile lead to one more build. */
  #update(): Promise<void> {
    this.#isOutdated = true;
    return (this.#updating ??= this.#updateWhileOutdated().finally(() => { this.#updating = null; }));
  }

  async #updateWhileOutdated(): Promise<void> {
    while (this.#isOutdated && !this.#isOver) {
      this.#isOutdated = false;
      const start = performance.now();
      try {
        const app = await buildApp(this.#options.directory, { ...this.#options, development: true });
        if (this.#isOver) return;
        this.#watcher.include(app.sources.map(path => dirname(path)));
        await this.#show(app);
      } catch (error) {
        if (this.#isOver) return;
        (this.#options.onError ?? console.error)(error);
        this.#showProblem(error);
        continue;
      }
      console.log(`harpy: ready in ${Math.round(performance.now() - start)} ms`);
    }
    await this.#watcher.refresh();
  }

  async #show(app: App): Promise<void> {
    const assets = Assets.of(app);
    const styles = assets.addressOf("/harpy/page.css");
    const version = Bun.hash([app.html, assets.addressOf("/harpy/page.js"), styles === null].join("\n")).toString(36);
    const isNewPage = this.#status.version !== null && this.#status.version !== version;
    const extendPage = (page: string) => addToHead(page, clientTag(version));

    if (haveSame(this.#features, app.serverFeatures)) {
      this.#serve(this.#running!.handlersFor(app, extendPage));
      return this.#tell({ version, styles, problem: null });
    }
    const memory = new ReloadMemory();
    const running = await startServer(this.#options, app.serverFeatures, memory);
    if (this.#isOver) return void running.stop();
    // Nothing waits from here on, so no message gets lost between the two.
    this.#states = { ...this.#states, ...this.#running?.remember() };
    memory.recall(this.#states);
    const webSockets = this.#running?.stop() ?? [];
    this.#running = running;
    this.#features = app.serverFeatures;
    this.#serve(running.handlersFor(app, extendPage));
    this.#tell({ version, styles, problem: null });
    // A page that loads its new code connects again by itself.
    if (!isNewPage) await running.takeOver(webSockets);
  }

  /** Pages stay as they are, with the problem in front. */
  #showProblem(error: unknown): void {
    const problem = describeProblem(error);
    this.#status = { ...this.#status, problem };
    if (this.#server === null) this.#serve(NO_APP);
    this.#tell(this.#status);
  }

  #tell(status: PageStatus): void {
    this.#status = status;
    this.#server!.publish(TOPIC, JSON.stringify(status));
  }

  /** Adds to what the app serves what its pages need to follow the code. */
  #serve({ routes, fetch, websocket }: Handlers): void {
    const { port, hostname } = { ...DEFAULT_ADDRESS, ...this.#options };
    const handlers: Handlers = {
      routes: {
        ...routes,
        [CLIENT_PATH]: () => new Response(this.#client, { headers: { "content-type": "text/javascript;charset=utf-8", "cache-control": "no-cache" } }),
        [STATUS_PATH]: (request, server) => {
          if (isFromOwnPage(hostname, request) && server.upgrade(request, { data: FOLLOWER })) return undefined;
          return new Response("Expected a WebSocket from the app's own page", { status: 403 });
        },
      },
      fetch,
      websocket: {
        ...websocket,
        open: webSocket => {
          if (!isFollower(webSocket)) return websocket.open?.(webSocket);
          webSocket.subscribe(TOPIC);
          webSocket.send(JSON.stringify(this.#status));
        },
        // Pages only listen on the other connection.
        message: (webSocket, message) => (isFollower(webSocket) ? undefined : websocket.message!(webSocket, message)),
        close: (webSocket, code, reason) => (isFollower(webSocket) ? undefined : websocket.close?.(webSocket, code, reason)),
      },
    };
    if (this.#server === null) this.#server = Bun.serve<Attached>({ port, hostname, ...handlers });
    else this.#server.reload(handlers);
  }
}

/** Shows the place in the app's code. A problem that Harpy found says so by itself, and Harpy's own code would only distract. */
function describeProblem(error: unknown): string {
  const isFromHarpy = error instanceof Error && error.stack?.split("\n").find(line => /^\s+at /.test(line))?.includes(import.meta.dir);
  return isFromHarpy ? error.message : Bun.stripANSI(Bun.inspect(error));
}

function clientTag(version: string): string {
  return `<script src="${CLIENT_PATH}" data-version="${version}"></script>`;
}

/** Bun imports a file again only if it has changed, so the same code means the same features. */
function haveSame(some: App["serverFeatures"] | null, others: App["serverFeatures"]): boolean {
  return some !== null && some.size === others.size && [...others].every(([name, feature]) => some.get(name) === feature);
}

async function bundleClient(): Promise<string> {
  const { outputs } = await Bun.build({ entrypoints: [`${import.meta.dir}/reload-client.ts`], target: "browser", format: "iife", minify: true });
  return outputs[0]!.text();
}
