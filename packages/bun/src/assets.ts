import type { BrowserFiles } from "./build.ts";

const TYPES: Readonly<Record<string, string>> = { js: "text/javascript;charset=utf-8", css: "text/css;charset=utf-8" };

/** Serves the app's code and styles compressed. Their addresses carry a version, so a browser loads each build once. */
export class Assets {
  readonly routes: Record<string, (request: Request) => Response> = {};
  readonly #versioned = new Map<string, string>();

  static of({ functionScript, workerScript, pageScript, pageStyles }: BrowserFiles): Assets {
    const assets = new Assets();
    if (functionScript !== null) assets.add("/harpy/functions.js", functionScript);
    assets.add("/harpy/worker.js", workerScript);
    assets.add("/harpy/page.js", pageScript);
    if (pageStyles !== null) assets.add("/harpy/page.css", pageStyles);
    return assets;
  }

  /** The address of a file with its version, if there is such a file. */
  addressOf(path: string): string | null {
    return this.#versioned.get(path) ?? null;
  }

  /** Add the files that others refer to first, because a new version of them changes the others too. */
  add(path: string, source: string): void {
    const text = this.withVersions(source);
    let compressed: Uint8Array<ArrayBuffer> | undefined;
    const version = Bun.hash(text).toString(36);
    this.#versioned.set(path, `${path}?v=${version}`);
    this.routes[path] = request => {
      const isVersioned = new URL(request.url).searchParams.get("v") === version;
      const headers = {
        "content-type": TYPES[path.slice(path.lastIndexOf(".") + 1)]!,
        "cache-control": isVersioned ? "public, max-age=31536000, immutable" : "no-cache",
        vary: "accept-encoding",
      };
      if (!/\bgzip\b/.test(request.headers.get("accept-encoding") ?? "")) return new Response(text, { headers });
      return new Response((compressed ??= Bun.gzipSync(text)), { headers: { ...headers, "content-encoding": "gzip" } });
    };
  }

  /** Puts the version into every address of a file in `text`. */
  withVersions(text: string): string {
    // Only whole addresses in quotes.
    for (const [path, versioned] of this.#versioned) text = text.replaceAll(new RegExp(`(["'\`])${path}\\1`, "g"), `$1${versioned}$1`);
    return text;
  }
}
