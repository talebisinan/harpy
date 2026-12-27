import type { BunPlugin } from "bun";
import { parseSync } from "oxc-parser";
import { prepareJsx } from "./prepared-jsx.ts";
import { childrenOf, isNode, type Node } from "./syntax.ts";

/** Their props take live values. Other components may expect a plain one. */
const LIVE_COMPONENTS = new Set(["@harpy/harpy", "@harpy/ui"]);
/** A call here makes the handler, the key function or the component to use, once. */
const FIXED_PROPS = /^(on.*|key|as)$/i;
/** `await` and `yield` belong to the function around them, so they cannot move into another. */
const BOUND = new Set(["AwaitExpression", "YieldExpression"]);
const APP_CODE = /^(?!.*[\\/]node_modules[\\/]).*\.[jt]sx$/;

/**
 * Makes calls in JSX live, so that `{count()}` means the same as `{() => count()}`.
 * Everything stays on its line, so errors still point to the right place.
 */
export function makeCallsLive(path: string, source: string): string {
  const { program, errors } = parseSync(path, source);
  // The bundler describes such errors better.
  if (errors.length > 0) return source;
  const root = program as unknown as Node;
  const expressions = findLive(root, namesFromHarpy(root));
  let code = "";
  let position = 0;
  // Objects need the brackets, and in all others they do no harm.
  const marks = expressions.flatMap(({ start, end }) => [{ at: start, text: "() => (" }, { at: end, text: ")" }]);
  for (const { at, text } of marks.sort((a, b) => a.at - b.at)) {
    code += source.slice(position, at) + text;
    position = at;
  }
  return code + source.slice(position);
}

/** What a build does with the JSX of an app. */
export function compileJsx(path: string, source: string): string {
  return prepareJsx(path, makeCallsLive(path, source));
}

/** Applies `compileJsx` to an app's own code, in a build or for everything that Bun imports from then on. */
export const liveExpressions: BunPlugin = transformsAppCode(compileJsx);

/**
 * Like `liveExpressions`, for a build that compiles to machine code. That reads the types of the code it is given,
 * and what `prepareJsx` writes does not fit them.
 */
export const liveExpressionsForCompiling: BunPlugin = transformsAppCode(makeCallsLive);

function transformsAppCode(transform: (path: string, source: string) => string): BunPlugin {
  return {
    name: "harpy-live-expressions",
    setup(build) {
      build.onLoad({ filter: APP_CODE }, async ({ path }) => ({
        contents: transform(path, await Bun.file(path).text()),
        loader: path.endsWith(".tsx") ? "tsx" : "jsx",
      }));
    },
  };
}

function namesFromHarpy({ body }: Node): ReadonlySet<string> {
  const names = new Set<string>();
  for (const statement of body as readonly Node[]) {
    if (statement.type !== "ImportDeclaration" || !LIVE_COMPONENTS.has(statement["source"].value)) continue;
    for (const { local } of statement["specifiers"] as readonly Node[]) names.add(local.name);
  }
  return names;
}

function findLive(node: Node, harpyNames: ReadonlySet<string>): Node[] {
  const found: Node[] = [];
  const visit = (node: Node): void => {
    if (node.type === "JSXElement") {
      const { name, attributes } = node["openingElement"] as Node;
      if (takesLiveProps(name, harpyNames)) (attributes as readonly Node[]).forEach(add);
    }
    if (node.type === "JSXElement" || node.type === "JSXFragment") (node["children"] as readonly Node[]).forEach(addContent);
    for (const child of childrenOf(node)) visit(child);
  };
  const add = (attribute: Node): void => {
    if (attribute.type === "JSXAttribute" && !FIXED_PROPS.test(String(attribute["name"].name)) && isNode(attribute["value"])) {
      addContent(attribute["value"]);
    }
  };
  const addContent = (container: Node): void => {
    if (container.type === "JSXExpressionContainer" && hasCall(container["expression"])) found.push(container["expression"]);
  };
  visit(node);
  return found;
}

function takesLiveProps(name: Node, harpyNames: ReadonlySet<string>): boolean {
  if (name.type === "JSXNamespacedName") return true;
  let root = name;
  while (root.type === "JSXMemberExpression") root = root["object"];
  const text = root["name"] as string;
  return harpyNames.has(text) || (root === name && /^[a-z]/.test(text));
}

/** Whether evaluating `expression` calls something and could do so again. */
function hasCall(expression: Node): boolean {
  return contains(expression, isCall, true) && !contains(expression, ({ type }) => BOUND.has(type), false);
}

function isCall({ type }: Node): boolean {
  return type === "CallExpression" || type === "TaggedTemplateExpression";
}

/** Functions in it run on their own, and so does JSX as far as calls are concerned. */
function contains(node: Node, isWanted: (node: Node) => boolean, skipsJsx: boolean): boolean {
  if (/Function/.test(node.type) || (skipsJsx && /^JSX(Element|Fragment)$/.test(node.type))) return false;
  return isWanted(node) || childrenOf(node).some(child => contains(child, isWanted, skipsJsx));
}
