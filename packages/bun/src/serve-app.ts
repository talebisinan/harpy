import type { Server } from "bun";
import { buildApp } from "./build.ts";
import { DevelopmentServer, isDevelopment } from "./development.ts";
import { listen, type Attached, type ServeOptions } from "./serve.ts";

/**
 * Serves an app's page, its background code and its server features. It builds them first, unless `harpy build`
 * already did. Started with `bun --hot`, it also brings every change of the code to the open pages.
 */
export async function serveApp(options: ServeOptions): Promise<Server<Attached>> {
  if (isDevelopment) return DevelopmentServer.start(options);
  return listen(options, await buildApp(options.directory, options));
}
