import { relative } from "node:path";
import { parseStatements, readFiles, type Node } from "./syntax.ts";

/** A file of functions that run in the background. */
export interface FunctionFile {
  readonly path: string;
  /** By the name they are exported under, with a name that is unique in the app. */
  readonly functions: ReadonlyMap<string, string>;
}

/** Finds every `*.background.ts(x)` file under `directory`. */
export function findFunctionFiles(directory: string): Promise<FunctionFile[]> {
  return readFiles(directory, ".background", (path, source) => readFunctionFile(path, source, relative(directory, path)));
}

export function readFunctionFile(path: string, source: string, uniquePath: string): FunctionFile {
  const names = parseStatements(path, source).filter(({ type }) => type.startsWith("Export")).flatMap(statement => {
    if (statement["exportKind"] === "type" || statement["declaration"]?.type.startsWith("TS")) return [];
    if (statement.type !== "ExportNamedDeclaration" || statement["declaration"]?.type !== "VariableDeclaration") throw unsupported(path);
    return (statement["declaration"].declarations as Node[]).map(({ id, init }) => {
      const callee = init?.type === "CallExpression" ? init["callee"] : null;
      if (id.type !== "Identifier" || callee?.object?.name !== "runOn" || callee.property.name !== "background") throw unsupported(path);
      return id.name as string;
    });
  });
  return { path, functions: new Map(names.map(name => [name, `${uniquePath}#${name}`])) };
}

function unsupported(path: string): Error {
  return new Error(
    `${path}: a background file may only export functions and types. Write functions as \`export const x = runOn.background(...)\``,
  );
}
