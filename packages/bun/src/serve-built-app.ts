import type { FeatureDefinition } from "@harpy/bridge";
import type { Server } from "bun";
import type { App, BrowserFiles } from "./build.ts";
import { listen, type Attached, type ServeOptions } from "./serve.ts";

/** What `harpy build` puts in place of the app's folder. */
export interface BuiltApp extends BrowserFiles {
  /** Runs the code of the server features. As without a build, that happens only once the app is served. */
  readonly loadServerFeatures: () => Promise<Iterable<readonly [name: string, feature: FeatureDefinition<any>]>>;
}

/** The `serveApp` of a build. It needs neither the app's folder nor anything that can build. */
export async function serveBuiltApp(options: ServeOptions, { loadServerFeatures, ...files }: BuiltApp): Promise<Server<Attached>> {
  if (options.debug) throw new Error("A build has no debugging view. For `debug`, start the app from its source files");
  const serverFeatures: App["serverFeatures"] = new Map(await loadServerFeatures());
  return listen(options, { ...files, serverFeatures });
}
