import { parseSync } from "oxc-parser";
import { childrenOf, type Node } from "./syntax.ts";

/** A larger element could need more slots than a template has. Its parts are then prepared one by one. */
const MAX_PARTS = 200;
/** Such a file may make its JSX for another library. */
const OTHER_JSX = /@jsxRuntime|@jsxImportSource(?!\s+@harpy\/)/;

/**
 * Writes the fixed parts of an element once for the whole file, so that each copy is only the list of its values.
 * Elements with spread props or `key`, and anything else in doubt, stay ordinary JSX. Everything stays on its
 * line, so errors still point to the right place.
 */
export function prepareJsx(path: string, source: string): string {
  const { program, errors } = parseSync(path, source);
  if (errors.length > 0 || OTHER_JSX.test(source)) return source;
  const builders: string[] = [];

  /** The code of `node`, with all elements in it prepared where possible. */
  const rewrite = (node: Node): string => {
    if (isPreparable(node)) return prepare(node);
    let code = "";
    let position = node.start;
    for (const { element, isJsxChild } of findPreparable(node)) {
      const prepared = prepare(element);
      code += source.slice(position, element.start) + (isJsxChild ? `{${prepared}}` : prepared);
      position = element.end;
    }
    return code + source.slice(position, node.end);
  };

  const prepare = (element: Node): string => {
    let values = "";
    let count = 0;
    let position = element.start;
    const newlines = (end: number): string => "\n".repeat(source.slice(position, end).split("\n").length - 1);
    /** Takes the code of `node` as the next value and returns what stands for it in the fixed parts. */
    const value = (node: Node): string => {
      values += newlines(node.start) + rewrite(node) + ", ";
      position = node.end;
      return `{${count++}}`;
    };

    const fixed = (node: Node): string => {
      const { name, attributes, selfClosing } = node["openingElement"] as Node;
      const tag = source.slice(name.start, name.end);
      let code = `<${tag}`;
      for (const attribute of attributes as readonly Node[]) {
        const given = attribute["value"] as Node | null;
        const isExpression = given?.type === "JSXExpressionContainer" && !isString(given["expression"]);
        code += isExpression
          ? ` ${source.slice(attribute["name"].start, attribute["name"].end)}=${value(given["expression"])}`
          : ` ${source.slice(attribute.start, attribute.end)}`;
      }
      if (selfClosing) return `${code} />`;
      code += ">";
      for (const child of node["children"] as readonly Node[]) {
        if (child.type === "JSXText") code += source.slice(child.start, child.end);
        else if (child.type === "JSXExpressionContainer") {
          const expression = child["expression"] as Node;
          // Empty ones stay, so that the texts around them stay apart.
          if (expression.type === "JSXEmptyExpression") code += "{}";
          else code += isString(expression) ? source.slice(child.start, child.end) : value(expression);
        } else code += isPreparable(child) ? fixed(child) : value(child);
      }
      return `${code}</${tag}>`;
    };

    const index = builders.length;
    // Reserved first, because values can hold elements of their own.
    builders.push("");
    builders[index] = `var harpyForm${index}_;\nfunction harpyBuild${index}_() { return ${fixed(element)}; }`;
    const rest = newlines(element.end);
    return `({ kind: "prepared", form: harpyForm${index}_ ??= harpyBuild${index}_(), values: [${values}${rest}] })`;
  };

  const code = rewrite({ ...(program as unknown as Node), start: 0, end: source.length });
  return builders.length === 0 ? code : `${code}\n${builders.join("\n")}`;
}

interface Found {
  readonly element: Node;
  /** Whether it stands between tags or as an attribute's value, where code needs braces. */
  readonly isJsxChild: boolean;
}

/** The outermost elements inside `node` that can be prepared, in the order they are written. */
function findPreparable(node: Node): Found[] {
  const found: Found[] = [];
  const visit = (node: Node): void => {
    const isElement = node.type === "JSXElement";
    const isJsx = isElement || node.type === "JSXFragment" || node.type === "JSXAttribute";
    for (const child of childrenOf(node)) {
      // Inside an element that stays ordinary, its own elements do too. They belong to the same template.
      const staysWithParent = isElement && isIntrinsic(node) && child.type === "JSXElement" && isIntrinsic(child);
      if (!staysWithParent && isPreparable(child)) found.push({ element: child, isJsxChild: isJsx && child.type === "JSXElement" });
      else visit(child);
    }
  };
  visit(node);
  return found.sort((a, b) => a.element.start - b.element.start);
}

/** Whether it is an element of the page, and not a component. */
function isIntrinsic({ openingElement }: Node & { openingElement?: Node }): boolean {
  const name = openingElement!["name"] as Node;
  return name.type === "JSXIdentifier" && /^[a-z]/.test(name["name"]);
}

function isPreparable(node: Node): boolean {
  return node.type === "JSXElement" && isIntrinsic(node) && isPlain(node) && countParts(node) <= MAX_PARTS;
}

/** Whether all of its attributes and children are written out. */
function isPlain(node: Node): boolean {
  const names = new Set<string>();
  const { attributes } = node["openingElement"] as Node;
  for (const attribute of attributes as readonly Node[]) {
    if (attribute.type !== "JSXAttribute") return false;
    const { name, value } = attribute as Node & { name: Node; value: Node | null };
    const text = name.type === "JSXNamespacedName" ? `${name["namespace"].name}:${name["name"].name}` : String(name["name"]);
    if (text === "key" || text === "children" || text === "__proto__" || names.has(text)) return false;
    names.add(text);
    if (value === null || value.type === "Literal") continue;
    if (value.type !== "JSXExpressionContainer" || value["expression"].type === "JSXEmptyExpression") return false;
  }
  return (node["children"] as readonly Node[]).every(({ type }) => type !== "JSXSpreadChild");
}

function countParts(node: Node): number {
  if (node.type !== "JSXElement" || !isIntrinsic(node)) return 1;
  return (node["children"] as readonly Node[]).reduce((sum, child) => sum + countParts(child), 1);
}

function isString(node: Node): boolean {
  return node.type === "Literal" && typeof (node as Node & { value: unknown }).value === "string";
}
