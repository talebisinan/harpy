import { parseSync } from "oxc-parser";
import { dirname, join } from "node:path";

/**
 * A package whose components need code on the page says so in its `package.json`:
 * `"harpy": { "page": { "Tabs": "./src/page/tabs.ts" } }`, with a file for each export.
 */
interface Package {
  readonly directory: string;
  readonly name: string;
  readonly pageCode: Readonly<Record<string, string>> | null;
  readonly dependencies: readonly string[];
}

interface Import {
  readonly from: string;
  /** What is imported, or "*" for everything. */
  readonly names: readonly string[];
}

const CODE_FILE = /\.[cm]?[jt]sx?$/;
const STYLESHEET = /\.css$/;

/** What an app needs on the page besides its own code. */
export interface PageFiles {
  /** The code of the components that it uses. */
  readonly code: readonly string[];
  /** The stylesheets that it imports, in the order of the imports. */
  readonly styles: readonly string[];
  /** Every file of the app that was searched. */
  readonly searched: readonly string[];
}

/** Searches `entries` and the files they import. */
export async function findPageFiles(entries: readonly string[]): Promise<PageFiles> {
  return new PageFileSearch().run(entries);
}

class PageFileSearch {
  /** Every file that was read, with the files it imports. */
  readonly #imports = new Map<string, readonly (string | null)[]>();
  readonly #found = new Set<string>();
  readonly #packages = new Map<string, Promise<Package | null>>();

  async run(entries: readonly string[]): Promise<PageFiles> {
    await Promise.all(entries.map(entry => this.#visit(entry)));
    return { code: [...this.#found].sort(), styles: this.#stylesOf(entries), searched: [...this.#imports.keys()] };
  }

  /** Files are read at the same time, so their order is only known afterwards. */
  #stylesOf(entries: readonly string[]): string[] {
    const seen = new Set<string>();
    const walk = (path: string | null): string[] => {
      if (path === null || seen.has(path)) return [];
      seen.add(path);
      return STYLESHEET.test(path) ? [path] : (this.#imports.get(path) ?? []).flatMap(walk);
    };
    return entries.flatMap(walk);
  }

  async #visit(path: string): Promise<void> {
    if (this.#imports.has(path) || !CODE_FILE.test(path)) return;
    const paths: (string | null)[] = [];
    this.#imports.set(path, paths);
    const imports = importsOf(path, await Bun.file(path).text());
    paths.push(...imports.map(({ from }) => resolve(from, dirname(path))));
    await Promise.all(imports.map((each, index) => this.#follow(paths[index]!, each)));
  }

  async #follow(path: string | null, { from, names }: Import): Promise<void> {
    // The bundler reports files that are missing. Built-in modules have no file.
    if (path === null || !path.startsWith("/") || STYLESHEET.test(path)) return;
    const owner = from.startsWith(".") ? null : await this.#packageOf(path);
    if (owner?.pageCode) {
      if (from === owner.name) this.#collect(owner, owner.pageCode, names);
      return;
    }
    if (!path.includes("/node_modules/") || from.startsWith(".") || (await this.#usesComponents(owner))) await this.#visit(path);
  }

  #collect({ directory }: Package, pageCode: Readonly<Record<string, string>>, names: readonly string[]): void {
    const used = names.includes("*") ? Object.keys(pageCode) : names.filter(name => Object.hasOwn(pageCode, name));
    for (const name of used) this.#found.add(join(directory, pageCode[name]!));
  }

  /** Reading every installed package would be slow, so only those that build on such components are read. */
  async #usesComponents(owner: Package | null): Promise<boolean> {
    if (owner === null) return false;
    const dependencies = await Promise.all(owner.dependencies.map(async name => {
      const path = resolve(name, owner.directory);
      return path?.startsWith("/") ? this.#packageOf(path) : null;
    }));
    return dependencies.some(dependency => dependency?.pageCode);
  }

  #packageOf(path: string): Promise<Package | null> {
    const directory = dirname(path);
    let owner = this.#packages.get(directory);
    if (owner === undefined) {
      owner = readPackage(directory).then(found => found ?? (directory === "/" ? null : this.#packageOf(directory)));
      this.#packages.set(directory, owner);
    }
    return owner;
  }
}

async function readPackage(directory: string): Promise<Package | null> {
  const file = Bun.file(join(directory, "package.json"));
  if (!(await file.exists())) return null;
  const { name, harpy, dependencies, peerDependencies } = await file.json();
  // Some packages have further files of that name inside, only to set the module type.
  if (typeof name !== "string") return null;
  return { directory, name, pageCode: harpy?.page ?? null, dependencies: Object.keys({ ...dependencies, ...peerDependencies }) };
}

function resolve(from: string, directory: string): string | null {
  try {
    return Bun.resolveSync(from, directory);
  } catch {
    return null;
  }
}

/** Every import that is still there once the types are gone. */
export function importsOf(path: string, source: string): Import[] {
  const { staticImports, staticExports, dynamicImports } = parseSync(path, source).module;
  const imports: Import[] = [];
  const add = (from: string, entries: readonly { readonly isType: boolean; readonly importName: ImportName }[]) => {
    const values = entries.filter(({ isType }) => !isType);
    if (entries.length === 0 || values.length > 0) imports.push({ from, names: values.map(({ importName }) => nameOf(importName)) });
  };
  for (const { moduleRequest, entries } of staticImports) add(moduleRequest.value, entries);
  for (const { entries } of staticExports) {
    for (const entry of entries) if (entry.moduleRequest) add(entry.moduleRequest.value, [entry]);
  }
  for (const { moduleRequest: { start, end } } of dynamicImports) {
    const literal = /^(["'`])([^$]*)\1$/.exec(source.slice(start, end));
    if (literal !== null) imports.push({ from: literal[2]!, names: ["*"] });
  }
  return imports;
}

interface ImportName {
  readonly kind: string;
  readonly name: string | null;
}

function nameOf({ kind, name }: ImportName): string {
  return kind === "Name" ? name! : kind === "Default" ? "default" : "*";
}
