import { dirname } from "node:path";
import { buildApp, type App } from "./build.ts";
import { FileWatcher } from "./file-watcher.ts";
import { startServer, type ServeOptions } from "./serve.ts";

export interface HandleOptions extends Pick<ServeOptions, "directory" | "onError"> {
  /**
   * Builds the app again when its code changes, so that the next visit gets the new code. For development.
   * Open pages stay as they are until they are loaded again.
   */
  readonly watch?: boolean;
}

/** Answers the requests for an app's pages and code. */
export interface RequestHandler {
  /** The page for the paths that the app shows something at, its code and styles, and a 404 for everything else. */
  fetch(request: Request): Promise<Response>;
  /** Stops watching the code. */
  stop(): void;
}

/**
 * Builds an app and answers the requests for its pages and code, for a server of your own that takes the
 * requests, such as `Bun.serve({ fetch: app.fetch })`. It is for apps whose features all run in the browser.
 * Server features need the connections that only `serveApp` accepts, so an app that has any is refused.
 */
export async function handleRequests({ directory, onError = console.error, watch = false }: HandleOptions): Promise<RequestHandler> {
  const build = async () => {
    const app = await buildApp(directory, { development: false });
    refuseServerFeatures(app);
    const running = await startServer({ directory, onError }, app.serverFeatures);
    return { answer: running.answerFor(app), sources: app.sources, stop: () => void running.stop() };
  };
  let { answer, sources, stop } = await build();
  const watcher = watch ? new FileWatcher(directory, () => void rebuild()) : null;
  /** One after the other, and the old code stays if the new one cannot be built. */
  let rebuilding: Promise<void> = Promise.resolve();
  const rebuild = () => (rebuilding = rebuilding.then(async () => {
    try {
      const before = stop;
      ({ answer, sources, stop } = await build());
      before();
      await follow();
    } catch (error) {
      onError(error);
    }
  }));
  const follow = async () => {
    watcher?.include(sources.map(path => dirname(path)));
    await watcher?.refresh();
  };
  await follow();
  return {
    async fetch(request) {
      // What is being built is what the visitor should get.
      await rebuilding;
      return answer(request);
    },
    stop() {
      watcher?.close();
      stop();
    },
  };
}

function refuseServerFeatures({ serverFeatures }: Pick<App, "serverFeatures">): void {
  if (serverFeatures.size === 0) return;
  const names = [...serverFeatures.keys()].map(name => `"${name}"`).join(", ");
  throw new Error(`${names} would run on the server, and handleRequests only answers for pages and code. Use serveApp, or let every feature run in the browser`);
}
