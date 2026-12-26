import type { Place } from "@harpy/bridge";
import { Path } from "@harpy/bridge/host";
import { parseStatements, readChain, readFiles, type Node } from "./syntax.ts";

const PLACES: readonly string[] = ["background", "page", "server", "both"] satisfies Place[];
const DEFAULT_PLACE: Place = "background";

export interface ExportedFeature {
  readonly exportName: string;
  /** The name used in messages: the argument of `defineFeature`. */
  readonly name: string;
  readonly place: Place;
  /** The names of its steps. Some take code that other features do without. */
  readonly steps: readonly string[];
  /** The pages it belongs to, as its `route` says. */
  readonly path?: string;
  /** What `describe` says, if that is a plain text. */
  readonly description?: string;
}

export interface FeatureFile {
  readonly path: string;
  readonly place: Place;
  readonly features: readonly ExportedFeature[];
}

/** Finds every `*.feature.ts(x)` file under `directory`. */
export async function findFeatureFiles(directory: string): Promise<FeatureFile[]> {
  const files = await readFiles(directory, ".feature", readFeatureFile);
  const owners = new Map<string, string>();
  for (const { path, features } of files) {
    for (const { name } of features) {
      const owner = owners.get(name);
      if (owner !== undefined) throw new Error(`Two features are named "${name}", in ${owner} and ${path}`);
      owners.set(name, path);
    }
  }
  return files;
}

/**
 * Reads which features a file exports and where they run, without running it.
 * Running it could open databases or need a browser.
 */
export function readFeatureFile(path: string, source: string): FeatureFile {
  const features: ExportedFeature[] = [];
  for (const statement of parseStatements(path, source)) {
    if (statement.type !== "ExportNamedDeclaration") {
      if (statement.type.startsWith("Export")) throw unsupported(path);
      continue;
    }
    if (statement.exportKind === "type") continue;
    const { declaration } = statement;
    if (declaration?.type.startsWith("TS")) continue;
    if (declaration?.type === "VariableDeclaration") {
      for (const variable of declaration.declarations) features.push(readVariable(path, variable));
    } else throw unsupported(path);
  }

  const place = features[0]?.place;
  if (place === undefined) throw new Error(`${path} does not export a feature`);
  if (features.some(feature => feature.place !== place)) {
    throw new Error(`${path} mixes places. Give features that run in different places a file each`);
  }
  return { path, place, features };
}

function readVariable(path: string, { id, init }: Node): ExportedFeature {
  let place = DEFAULT_PLACE;
  let call: Node | null = init;
  const chosen = call?.type === "CallExpression" ? placeOf(call["callee"]) : null;
  if (chosen !== null) {
    place = chosen;
    call = call!["arguments"][0] ?? null;
  }
  const { name, steps = [] } = readChain(call) ?? {};
  if (id.type !== "Identifier" || name?.type !== "Literal" || typeof name.value !== "string") throw unsupported(path);
  if (steps.some(({ callee }) => callee.property.name === "acceptWebSocket") && place !== "server" && place !== "both") {
    throw new Error(`${path}: other programs can only connect to a feature on the server. Put it inside \`runOn.server\` or \`runOn.both\``);
  }
  const textOf = (step: string): string | null | undefined => {
    const found = steps.find(({ callee }) => callee.property.name === step);
    return found === undefined ? undefined : readText(found["arguments"][0]);
  };
  const route = textOf("route");
  if (route === null) throw new Error(`${path}: write the path of a \`route\` as a plain text. Harpy reads it without running the file`);
  const description = textOf("describe");
  return {
    exportName: id.name, name: name.value, place, steps: steps.map(({ callee }) => callee.property.name).reverse(),
    ...(route === undefined ? {} : { path: requireOwnPath(path, route) }),
    ...(typeof description === "string" ? { description } : {}),
  };
}

/** Null if it takes running the code to know. */
function readText(node: Node | undefined): string | null {
  if (node?.type === "Literal" && typeof node["value"] === "string") return node["value"];
  if (node?.type === "TemplateLiteral" && node["expressions"].length === 0) return node["quasis"][0].value.cooked;
  return null;
}

function requireOwnPath(file: string, text: string): string {
  const path = new Path(text);
  if (isOwnPath(text)) throw new Error(`${file}: ${NOT_FOR_APPS}`);
  return path.text;
}

export const NOT_FOR_APPS = 'paths that start with "/harpy" or "/mcp" belong to Harpy itself';

export function isOwnPath(path: string): boolean {
  return /^\/(harpy|mcp)(\/|$)/.test(path);
}

/** Recognises `runOn.server` and the other places. */
function placeOf(node: Node): Place | null {
  if (node.type !== "MemberExpression" || node["object"].name !== "runOn") return null;
  const name = node["property"].name;
  if (!PLACES.includes(name)) throw new Error(`runOn.${name} is not a place`);
  return name as Place;
}

function unsupported(path: string): Error {
  return new Error(
    `${path}: a feature file may only export features and types. ` +
      'Write features as `export const X = defineFeature("name")` with its steps, optionally inside `runOn.<place>(...)`',
  );
}
