import { dirname } from "node:path";

const STYLESHEET = "/harpy/page.css";
const IMPORT = /@import\s+(["'])(\.[^"']+|[^"':/][^"':]*)\1\s*;/g;
const REMOTE_IMPORT = /@import\s[^;]*;/g;
const COMMENT = /\/\*[\s\S]*?\*\//g;

/**
 * Joins stylesheets and what they import into one. The browser gets the rules as they were written:
 * the bundler would rewrite `light-dark()`, and then an app could not switch its colors any more.
 */
export async function joinStyles(paths: readonly string[]): Promise<string> {
  const included = new Set<string>();
  const parts: string[] = [];
  for (const path of paths) parts.push(await read(path, included));
  const rules = parts.filter(Boolean).join("\n");
  // What comes from another website, such as a font, only counts before all rules.
  const remote = rules.match(REMOTE_IMPORT) ?? [];
  return [...remote, rules.replace(REMOTE_IMPORT, "").replace(/\n+/g, "\n").trim()].join("\n");
}

async function read(path: string, included: Set<string>): Promise<string> {
  if (included.has(path)) return "";
  included.add(path);
  const source = (await Bun.file(path).text()).replace(COMMENT, "");
  let result = "";
  let end = 0;
  for (const match of source.matchAll(IMPORT)) {
    const imported = await read(Bun.resolveSync(match[2]!, dirname(path)), included);
    result += source.slice(end, match.index) + imported;
    end = match.index + match[0].length;
  }
  return (result + source.slice(end)).replace(/\s*\n\s*/g, "\n").trim();
}

/** Loads the app's styles before everything else in the head, unless the page already says where. */
export function linkStyles(html: string): string {
  if (html.includes(STYLESHEET)) return html;
  return addToHead(html, `<link rel="stylesheet" href="${STYLESHEET}" />`);
}

/** Puts `element` before everything else in the head. */
export function addToHead(html: string, element: string): string {
  const head = /<head(\s[^>]*)?>/i.exec(html) ?? /^\s*(<!doctype[^>]*>)?/i.exec(html)!;
  const start = head.index + head[0].length;
  return `${html.slice(0, start)}\n    ${element}${html.slice(start)}`;
}
