import { parseSync } from "oxc-parser";
import { identifiersIn, isNode, readChain, type Node } from "./syntax.ts";

/** The first state comes from the server, and checks, storage and side effects happen there. */
const SERVER_STEPS: readonly unknown[] = ["repository", "authorize", "after", "webSocket", "eventSource", "acceptWebSocket"];

interface Cut {
  readonly start: number;
  readonly end: number;
  readonly replacement: string;
}

/**
 * Reduces the file of a `runOn.both` feature to what the browser needs. It cuts the
 * steps that only matter on the server, and then everything that only those used,
 * such as databases and secrets.
 */
export function toBrowserCode(path: string, source: string): string {
  const { program } = parseSync(path, source);
  const statements = program.body as unknown as Node[];
  const features = statements.filter(({ type }) => type === "ExportNamedDeclaration");
  const cuts = features.flatMap(statement => cutsIn({ path, source }, statement));

  const isCut = (node: Node) => cuts.some(({ start, end }) => node.start >= start && node.end <= end);
  const kept = new Set(features);
  const used = new Set(features.flatMap(statement => identifiersIn(statement, isCut)));
  for (let grew = true; grew; ) {
    grew = false;
    for (const statement of statements) {
      if (kept.has(statement) || !namesDeclaredBy(statement).some(name => used.has(name))) continue;
      requireBrowserSafe(path, statement);
      kept.add(statement);
      for (const name of identifiersIn(statement)) used.add(name);
      grew = true;
    }
  }
  return statements
    .filter(statement => kept.has(statement))
    .map(statement => applyCuts(source, statement, cuts))
    .join("\n");
}

interface File {
  readonly path: string;
  readonly source: string;
}

function cutsIn(file: File, statement: Node): Cut[] {
  if (statement["declaration"]?.type !== "VariableDeclaration") return [];
  const variables: readonly Node[] = statement["declaration"].declarations;
  return variables.flatMap(({ init }) => (readChain(init) ?? readChain(init["arguments"][0]))!.steps.flatMap(step => cutStep(file, step)));
}

function cutStep(file: File, { callee, arguments: args, end }: Node): Cut[] {
  if (callee.computed) throw notInline(file, callee.property);
  const { object: { end: start }, property: { name } } = callee;
  // The chain needs this step, because it decides which others there are.
  if (name === "state") return [{ start, end, replacement: ".state(undefined)" }];
  if (SERVER_STEPS.includes(name)) return [{ start, end, replacement: "" }];
  return name === "action" ? cutChecks(file, args[1]) : [];
}

/** Cuts who may send a message. Anything but a plain object could hide such a check. */
function cutChecks(file: File, about: Node | undefined): Cut[] {
  if (about?.type === "Literal" || about?.type === "TemplateLiteral") return [];
  if (about === undefined) return [];
  if (about.type !== "ObjectExpression") throw notInline(file, about);
  const properties: readonly Node[] = about["properties"];
  const hidden = properties.find(({ type, computed }) => type === "SpreadElement" || computed);
  if (hidden !== undefined) throw notInline(file, hidden);
  return properties
    .filter(({ key }) => (key.name ?? key.value) === "authorize")
    .map(({ start, end }) => ({ start, end, replacement: "authorize: undefined" }));
}

function notInline({ path, source }: File, { start, end }: Node): Error {
  const line = source.slice(0, start).split("\n").length;
  return new Error(
    `${path}:${line}: \`${source.slice(start, end)}\` could hide an \`authorize\`, which Harpy has to keep out of the browser. ` +
      "Inside a runOn.both feature, write what describes an action as a plain object, with every property in it",
  );
}

function namesDeclaredBy(statement: Node): string[] {
  if (statement.type === "ImportDeclaration") {
    return (statement["specifiers"] as Node[]).map(({ local }) => local.name);
  }
  if (statement.type === "VariableDeclaration") {
    return (statement["declarations"] as Node[]).flatMap(({ id }) => identifiersIn(id));
  }
  return isNode(statement["id"]) ? [statement["id"]["name"]] : [];
}

function requireBrowserSafe(path: string, statement: Node): void {
  const module: unknown = statement.type === "ImportDeclaration" ? statement["source"].value : null;
  if (typeof module === "string" && statement["importKind"] !== "type" && /^(bun|node):|^bun$/.test(module)) {
    throw new Error(
      `${path}: "${module}" only works on the server. In a runOn.both feature only \`state\`, \`repository\`, \`after\` and \`authorize\` may use it`,
    );
  }
  if (statement.type !== "VariableDeclaration") return;
  for (const { init } of statement["declarations"] as Node[]) {
    if (init?.type === "CallExpression" && init["callee"].name === "createState") {
      throw new Error(
        `${path}: a state outside a runOn.both feature would differ between the browser and the server. ` +
          "Put it in the `state` of the feature",
      );
    }
  }
}

function applyCuts(source: string, { start, end }: Node, cuts: readonly Cut[]): string {
  let code = "";
  let position = start;
  for (const cut of cuts.filter(cut => cut.start >= start && cut.end <= end).sort((a, b) => a.start - b.start)) {
    code += source.slice(position, cut.start) + cut.replacement;
    position = cut.end;
  }
  return code + source.slice(position, end);
}
