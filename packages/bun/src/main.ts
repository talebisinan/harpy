#!/usr/bin/env bun
import { relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { buildForProduction } from "./production-build.ts";

const USAGE = `Usage: harpy build [serve.ts] [--outdir dist] [--compile]

Writes a server that has the whole app in it. Start it with: bun dist/serve.js
With --compile, it is a program that needs no Bun, compiled ahead of time: dist/serve`;

try {
  const { positionals: [command, entry = "serve.ts", ...others], values: { outdir, compile } } = parseArgs({
    allowPositionals: true,
    options: { outdir: { type: "string", default: "dist" }, compile: { type: "boolean", default: false } },
  });
  if (command !== "build" || others.length > 0) throw new Error(USAGE);
  const start = performance.now();
  const files = await buildForProduction({ entry: resolve(entry), outdir: resolve(outdir), compile });
  const code = files.filter(({ path }) => !path.endsWith(".map"));
  const kilobytes = Math.ceil(code.reduce((sum, { bytes }) => sum + bytes, 0) / 1024);
  console.log(`harpy: built ${relative(process.cwd(), code[0]!.path)} in ${Math.round(performance.now() - start)} ms, ${kilobytes} KB`);
} catch (error) {
  // The bundler's errors show the place in the code.
  console.error(error instanceof AggregateError ? error : (error as Error).message);
  process.exit(1);
}
