import { parseSync } from "oxc-parser";
import { filesIn } from "./files.ts";

/** A syntax node. Only a few fields matter here, and every use checks `type` first. */
export type Node = {
  readonly type: string;
  readonly start: number;
  readonly end: number;
  readonly [field: string]: any;
};

/** The statements of a file that has to be correct. */
export function parseStatements(path: string, source: string): readonly Node[] {
  const { program, errors } = parseSync(path, source);
  if (errors.length > 0) throw new Error(`${path}: ${errors[0]!.message}`);
  return program.body as unknown as Node[];
}

/** Reads every file of the app whose name ends in `suffix`, in a fixed order. */
export async function readFiles<T>(directory: string, suffix: string, read: (path: string, source: string) => T): Promise<T[]> {
  const paths = await filesIn(directory);
  const own = paths.filter(path => path.endsWith(`${suffix}.ts`) || path.endsWith(`${suffix}.tsx`)).sort((a, b) => a.localeCompare(b));
  return Promise.all(own.map(async path => read(path, await Bun.file(path).text())));
}

/** The steps of `defineFeature("name").state(...).render(...)`, the last one first. Null if `node` is something else. */
export function readChain(node: Node | null): { readonly name: Node | undefined; readonly steps: readonly Node[] } | null {
  const steps: Node[] = [];
  for (let call = node; call?.type === "CallExpression"; call = call["callee"].object ?? null) {
    if (call["callee"].name === "defineFeature") return { name: call["arguments"][0], steps };
    steps.push(call);
  }
  return null;
}

export function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && typeof (value as Node).type === "string";
}

export function childrenOf(node: Node): Node[] {
  return Object.values(node).flatMap(value => (Array.isArray(value) ? value : [value])).filter(isNode);
}

/** Every name that code refers to. It can list too many, such as a name shadowed further in, but never too few. */
export function identifiersIn(node: Node, isLeftOut: (node: Node) => boolean = () => false): string[] {
  if (isLeftOut(node)) return [];
  if (node.type === "Identifier" || node.type === "JSXIdentifier") return [node["name"]];
  // In `a.b` and `{ b: 1 }`, `b` is not a name of its own.
  const skipped =
    node["computed"] === true ? null
    : node.type === "MemberExpression" ? "property"
    : (node.type === "Property" && !node["shorthand"]) || /^(Method|Property)Definition$/.test(node.type) ? "key"
    : null;
  return Object.entries(node).flatMap(([field, value]) => {
    if (field === skipped) return [];
    const children: unknown[] = Array.isArray(value) ? value : [value];
    return children.filter(isNode).flatMap(child => identifiersIn(child, isLeftOut));
  });
}
