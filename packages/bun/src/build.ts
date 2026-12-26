import type { FeatureDefinition, Place } from "@harpy/bridge";
import type { BunPlugin } from "bun";
import { basename, dirname } from "node:path";
import { toBrowserCode } from "./browser-code.ts";
import { findFeatureFiles, type ExportedFeature, type FeatureFile } from "./feature-files.ts";
import { findFunctionFiles, type FunctionFile } from "./function-files.ts";
import { liveExpressions, makeCallsLive } from "./live-expressions.ts";
import { findPageFiles } from "./page-files.ts";
import { joinStyles } from "./styles.ts";

/** What the browser gets of an app. Plain data, so a build can keep it. */
export interface BrowserFiles {
  /** The app's `index.html`. */
  readonly html: string;
  readonly pageScript: string;
  /** What the app imports from `.css` files. Null if there is none. */
  readonly pageStyles: string | null;
  readonly workerScript: string;
  /** Runs single functions in the background. Null if the app has none. */
  readonly functionScript: string | null;
  /** All of them, wherever they run. */
  readonly features: readonly ExportedFeature[];
}

export interface App extends BrowserFiles {
  /** Features that run in this process. Only these can be reached from a page. */
  readonly serverFeatures: ReadonlyMap<string, FeatureDefinition<any>>;
  /** The files that the page's code consists of. They can be outside the app's folder. */
  readonly sources: readonly string[];
}

export interface BuildOptions {
  /** Makes code that is easy to read in the browser's tools, and that keeps states when it changes. */
  readonly development?: boolean;
  /** Whether to add the debugging view. Without it, none of its code is in the app. */
  readonly debug?: boolean;
}

const FUNCTIONS_MODULE = Bun.resolveSync("@harpy/bridge/functions", import.meta.dir);
const HOST_MODULE = Bun.resolveSync("@harpy/bridge/host", import.meta.dir);
const DEVELOPMENT_MODULE = Bun.resolveSync("@harpy/bridge/development", import.meta.dir);
/** Runs before the app's own code, because it is a module of its own. */
const KEEP_STATES_MODULE = Bun.resolveSync("@harpy/bridge/keep-states", import.meta.dir);
const PAGE_MODULE = Bun.resolveSync("@harpy/bridge/page", import.meta.dir);
/** Mounts the features. An app that names them in its HTML does not need it. */
const MAIN = ["main.ts", "main.tsx"];
/** Parts of the page's code that an app may not need, and what to say if it turns out that it does. */
const OPTIONAL_CODE = {
  features: {
    path: bridgeFile("feature-page.ts"),
    contents: failingExport("class FeaturePage { constructor() {", "} }", "This app has no features"),
  },
  routes: {
    path: bridgeFile("router.ts"),
    contents: failingExport("class Router { constructor() {", "} }", "This app has no features with a route"),
  },
  pageFeatures: {
    path: bridgeFile("local-features.ts"),
    contents: failingExport("function connectLocally() {", "}", "This app has no features that run on the page"),
  },
  itemActions: {
    path: bridgeFile("item-actions.ts"),
    contents: ["itemActions", "storageOf"]
      .map(name => failingExport(`function ${name}() {`, "}", "This app has no features with a schema"))
      .join("\n"),
  },
  connections: {
    path: bridgeFile("feature-connection.ts"),
    contents: ["webSocketOf", "eventSourceOf", "openConnections"]
      .map(name => failingExport(`function ${name}() {`, "}", "This app has no features with connections")).join("\n"),
  },
};
/** Adds the debugging view to the page. */
const DEBUG_MODULE = Bun.resolveSync("@harpy/debug", import.meta.dir);
const PAGE_ENTRY = "harpy-page-entry.ts";
const FUNCTIONS_ENTRY = "harpy-functions-entry.ts";
const WORKER_ENTRY = "harpy-worker-entry.ts";

/** Splits an app into the code for the page, for workers and for the server, and loads the last. */
export async function buildApp(directory: string, options?: BuildOptions): Promise<App> {
  const files = await findFeatureFiles(directory);
  const [{ sources, ...browserFiles }, serverFeatures] = await Promise.all([
    buildForBrowser(directory, files, options),
    importFeatures(serverFilesOf(files)),
  ]);
  return { ...browserFiles, serverFeatures, sources };
}

/** The files whose features run in the server's process. */
export function serverFilesOf(files: readonly FeatureFile[]): readonly FeatureFile[] {
  return files.filter(({ place }) => place === "server" || place === "both");
}

/** Builds everything that the browser gets. Runs none of the app's code. */
export async function buildForBrowser(
  directory: string, files: readonly FeatureFile[], { development = false, debug = false }: BuildOptions = {},
): Promise<BrowserFiles & Pick<App, "sources">> {
  const functionFiles = await findFunctionFiles(directory);
  const runsIn = (...places: Place[]) => files.filter(file => places.includes(file.place));
  const features = files.flatMap(({ features }) => features);
  const workerFiles = runsIn("background", "both");
  const main = await findMain(directory);
  // Components can be used in any place, but the code that brings them to life is for the page.
  const { code: pageCode, styles, searched } = await findPageFiles([...main, ...files.map(({ path }) => path)]);
  // First, because they have to be there before any feature is mounted.
  const tools = [...(development ? [KEEP_STATES_MODULE] : []), ...(debug && files.length > 0 ? [DEBUG_MODULE] : [])];
  const calls = callFunctions(functionFiles);
  const unused = [
    ...(files.length === 0 ? [OPTIONAL_CODE.features] : []),
    ...(features.some(({ path }) => path !== undefined) ? [] : [OPTIONAL_CODE.routes]),
    ...(runsIn("page").length === 0 ? [OPTIONAL_CODE.pageFeatures] : []),
    ...unusedBy(runsIn("page")),
  ];
  const bundle = (entry: string, source: string, plugins: BunPlugin[]) =>
    bundleFor({ development, entry: `${directory}/${entry}`, source, plugins });
  const [html, pageScript, pageStyles, workerScript, functionScript] = await Promise.all([
    Bun.file(`${directory}/index.html`).text(),
    bundle(PAGE_ENTRY, importAll([...tools, ...pageCode, ...main]) + (main.length === 0 ? mountNamed(files) : ""), [loadFeatures(files, runsIn("page")), calls, leaveOut(unused)]),
    styles.length === 0 ? null : joinStyles(styles),
    bundle(WORKER_ENTRY, workerEntry(workerFiles, { development, debug }), [loadFeatures(files, workerFiles), calls, leaveOut(unusedBy(workerFiles))]),
    functionFiles.length === 0 ? null : bundle(FUNCTIONS_ENTRY, functionsEntry(functionFiles), [loadFeatures(files, [])]),
  ]);
  return { html, pageScript, pageStyles, workerScript, functionScript, features, sources: [...searched, ...styles] };
}

/** What only some steps of a feature need, if none of these files has one of them. */
function unusedBy(files: readonly FeatureFile[]): readonly Replacement[] {
  const has = (files: readonly FeatureFile[], ...names: string[]) =>
    files.some(({ features }) => features.some(({ steps }) => names.some(name => steps.includes(name))));
  // The server alone opens the connections of a feature that runs in both places.
  const connecting = files.filter(({ place }) => place !== "both");
  return [
    ...(has(files, "schema") ? [] : [OPTIONAL_CODE.itemActions]),
    ...(has(connecting, "webSocket", "eventSource") ? [] : [OPTIONAL_CODE.connections]),
  ];
}

async function findMain(directory: string): Promise<readonly string[]> {
  const paths = MAIN.map(name => `${directory}/${name}`);
  const exist = await Promise.all(paths.map(path => Bun.file(path).exists()));
  return paths.filter((_, index) => exist[index]);
}

interface Bundle {
  readonly entry: string;
  readonly source: string;
  readonly plugins: readonly BunPlugin[];
  readonly development: boolean;
}

async function bundleFor({ entry, source, plugins, development }: Bundle): Promise<string> {
  const result = await Bun.build({
    entrypoints: [entry],
    files: { [entry]: source },
    target: "browser",
    minify: !development,
    sourcemap: development ? "inline" : "none",
    // Also picks the JSX functions that leave out debugging details.
    define: { "process.env.NODE_ENV": '"production"' },
    // The first plugin that takes a file decides, so the general one comes last.
    plugins: [...plugins, stylesApart, liveExpressions],
  });
  return result.outputs[0]!.text();
}

/** Styles are loaded by a link in the page, so that it never shows without them. */
export const stylesApart: BunPlugin = {
  name: "harpy-styles",
  setup: build => void build.onLoad({ filter: /\.css$/ }, () => ({ contents: "", loader: "js" })),
};

interface Replacement {
  readonly path: string;
  readonly contents: string;
}

function bridgeFile(name: string): string {
  return `${dirname(HOST_MODULE)}/${name}`;
}

function failingExport(start: string, end: string, reason: string): string {
  const message = `${reason}. Features have to be in a file named *.feature.tsx`;
  return `export ${start} throw new Error(${JSON.stringify(message)}); ${end}`;
}

/** Keeps code that the app cannot reach out of the download. */
function leaveOut(replacements: readonly Replacement[]): BunPlugin {
  const byPath = new Map(replacements.map(({ path, contents }) => [path, contents]));
  const names = replacements.map(({ path }) => basename(path, ".ts"));
  return {
    name: "harpy-unused",
    setup(build) {
      build.onLoad({ filter: new RegExp(`[\\\\/](${names.join("|")})\\.ts$`) }, ({ path }) => {
        const contents = byPath.get(path);
        return contents === undefined ? undefined : { contents, loader: "js" };
      });
    },
  };
}

/** Turns functions that run in the background into calls, so their code and imports stay out. */
function callFunctions(files: readonly FunctionFile[]): BunPlugin {
  const byPath = new Map(files.map(file => [file.path, file]));
  return {
    name: "harpy-functions",
    setup(build) {
      build.onLoad({ filter: /\.background\.tsx?$/ }, ({ path }) => {
        const file = byPath.get(path);
        if (file === undefined) return undefined;
        const calls = [...file.functions].map(([exportName, name]) =>
          `export const ${exportName} = callInBackground(${JSON.stringify(name)});`);
        return { contents: [`import { callInBackground } from ${JSON.stringify(FUNCTIONS_MODULE)};`, ...calls].join("\n"), loader: "js" };
      });
    },
  };
}

function functionsEntry(files: readonly FunctionFile[]): string {
  const entries = files.flatMap((file, index) =>
    [...file.functions].map(([exportName, name]) => `[${JSON.stringify(name)}, file${index}.${exportName}]`));
  return `import { startFunctionWorker } from ${JSON.stringify(FUNCTIONS_MODULE)};
${importFiles(files)}
startFunctionWorker(new Map([${entries.join(", ")}]));`;
}

/** Loads only the code that runs in this place. Features elsewhere become a name, so their code and imports stay out. */
function loadFeatures(files: readonly FeatureFile[], included: readonly FeatureFile[]): BunPlugin {
  const byPath = new Map(files.map(file => [file.path, file]));
  return {
    name: "harpy-features",
    setup(build) {
      build.onLoad({ filter: /\.feature\.tsx?$/ }, async ({ path }) => {
        const file = byPath.get(path);
        if (file === undefined || included.includes(file)) {
          const source = await Bun.file(path).text();
          const contents = file?.place === "both" ? toBrowserCode(path, source) : source;
          return path.endsWith("x") ? { contents: makeCallsLive(path, contents), loader: "tsx" } : { contents, loader: "ts" };
        }
        const contents = file.features
          .map(({ exportName, name, place, path, description }) =>
            // Agents read what a page is for before they open it.
            `export const ${exportName} = ${JSON.stringify({ kind: "feature", name, place, ...(path === undefined ? {} : { path, description }) })};`)
          .join("\n");
        return { contents, loader: "js" };
      });
    },
  };
}

function importAll(paths: readonly string[]): string {
  return paths.map(path => `import ${JSON.stringify(path)};\n`).join("");
}

/** Imports what files export. A file is `file0`, `file1` and so on. */
function importFiles(files: readonly { readonly path: string }[]): string {
  return files.map(({ path }, index) => `import * as file${index} from ${JSON.stringify(path)};\n`).join("");
}

function listFeatures(files: readonly FeatureFile[]): string {
  return `[${files.flatMap((file, index) => file.features.map(({ exportName }) => `file${index}.${exportName}`)).join(", ")}]`;
}

function mountNamed(files: readonly FeatureFile[]): string {
  return `import { mountNamed } from ${JSON.stringify(PAGE_MODULE)};
${importFiles(files)}
mountNamed(${listFeatures(files)});`;
}

function workerEntry(files: readonly FeatureFile[], { development, debug }: Required<BuildOptions>): string {
  const [start, module] = development ? ["startWorkerWithMemory", DEVELOPMENT_MODULE] : ["startWorker", HOST_MODULE];
  return `import { ${start} } from ${JSON.stringify(module)};
${debug ? `import { Recorder } from ${JSON.stringify(HOST_MODULE)};` : ""}
${importFiles(files)}
const features = ${listFeatures(files)};
${start}(new Map(features.map(feature => [feature.name, feature]))${debug ? ', { recorder: new Recorder("background") }' : ""});`;
}

async function importFeatures(files: readonly FeatureFile[]): Promise<Map<string, FeatureDefinition<any>>> {
  const features = new Map<string, FeatureDefinition<any>>();
  Bun.plugin(liveExpressions);
  for (const file of files) {
    const module = (await import(file.path)) as Record<string, FeatureDefinition<any>>;
    for (const { exportName, name } of file.features) features.set(name, module[exportName]!);
  }
  return features;
}
