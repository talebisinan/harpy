import type { BunPlugin } from "bun";
import { readdir, rm } from "node:fs/promises";
import { basename, dirname, join, parse } from "node:path";
import { buildForBrowser, serverFilesOf, stylesApart, type BrowserFiles } from "./build.ts";
import { findFeatureFiles, type FeatureFile } from "./feature-files.ts";
import { liveExpressions, liveExpressionsForCompiling } from "./live-expressions.ts";

const SERVE_APP = join(import.meta.dir, "serve-app.ts");
const SERVE_BUILT_APP = join(import.meta.dir, "serve-built-app.ts");
/** What a build names the files that its server loads, so that the next one can tell them from others. */
const PART_NAMING = "harpy-[hash].[ext]";
const COMPILER_VERSION = "1.5.0";
const PART = /^harpy-[a-z0-9]+\.js(\.map)?$/;

export interface ProductionBuildOptions {
  /** The file that calls `serveApp`, in the app's folder. */
  readonly entry: string;
  /** The folder to write to. What an earlier build left there goes, and everything else stays. */
  readonly outdir: string;
  /** Compiles the server to machine code, in one executable that needs no Bun. */
  readonly compile?: boolean;
}

export interface WrittenFile {
  readonly path: string;
  readonly bytes: number;
}

/** Writes a server that has the whole app in it, so that it starts without building anything. */
export async function buildForProduction({ entry, outdir, compile = false }: ProductionBuildOptions): Promise<readonly WrittenFile[]> {
  if (compile && !Bun.semver.satisfies(Bun.version, `>=${COMPILER_VERSION}`)) {
    throw new Error(`\`--compile\` needs Bun ${COMPILER_VERSION} or later, and this is ${Bun.version}. Run \`bun upgrade\``);
  }
  if (!(await Bun.file(entry).exists())) throw new Error(`There is no ${entry}. Name the file that calls \`serveApp\``);
  const directory = dirname(entry);
  if (!(await Bun.file(join(directory, "index.html")).exists())) {
    throw new Error(`There is no index.html next to ${basename(entry)}. A build needs both in the app's folder`);
  }
  const files = await findFeatureFiles(directory);
  const { sources: _, ...browserFiles } = await buildForBrowser(directory, files);
  const builtApp = new BuiltAppPlugin(builtAppModule(browserFiles, serverFilesOf(files)));
  const { outputs } = await Bun.build({
    entrypoints: [entry],
    ...(compile ? executable(join(outdir, parse(entry).name)) : { outdir, naming: { chunk: PART_NAMING } }),
    target: "bun",
    // Names stay, so that errors on the server are easy to read.
    minify: { syntax: true, whitespace: true },
    sourcemap: "linked",
    // Keeps the order in which modules run. In one file, a feature that awaits at the top can break others.
    splitting: true,
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [builtApp.plugin, stylesApart, compile ? liveExpressionsForCompiling : liveExpressions],
  });
  if (!builtApp.isUsed) throw new Error(`${entry} does not call \`serveApp\` from @harpy/bun`);
  if (!compile) await removeOldParts(outdir, new Set(outputs.map(({ path }) => basename(path))));
  return outputs.map(({ path }) => ({ path, bytes: Bun.file(path).size }));
}

function executable(outfile: string): Pick<Bun.BuildConfig, "compile"> {
  // Bun reads `.env` for a server that it runs itself, so the executable does too.
  return { compile: { outfile, aot: true, autoloadDotenv: true } };
}

async function removeOldParts(outdir: string, current: ReadonlySet<string>): Promise<void> {
  const old = (await readdir(outdir)).filter(name => PART.test(name) && !current.has(name));
  await Promise.all(old.map(name => rm(join(outdir, name))));
}

/** Replaces the `serveApp` that builds by one that has the result. */
class BuiltAppPlugin {
  isUsed = false;
  readonly plugin: BunPlugin;

  constructor(contents: string) {
    this.plugin = {
      name: "harpy-built-app",
      setup: build => void build.onLoad({ filter: /[\\/]serve-app\.ts$/ }, ({ path }) => {
        if (path !== SERVE_APP) return undefined;
        this.isUsed = true;
        return { contents, loader: "js" };
      }),
    };
  }
}

function builtAppModule(browserFiles: BrowserFiles, serverFiles: readonly FeatureFile[]): string {
  // One after the other and not before `serveApp` is called, as without a build.
  const features = serverFiles.flatMap(({ path, features }) =>
    features.map(({ name, exportName }) => `[${JSON.stringify(name)}, (await import(${JSON.stringify(path)})).${exportName}]`));
  return `import { serveBuiltApp } from ${JSON.stringify(SERVE_BUILT_APP)};
const app = {
  ...${JSON.stringify(browserFiles)},
  loadServerFeatures: async () => [${features.join(", ")}],
};
export const serveApp = options => serveBuiltApp(options, app);`;
}
