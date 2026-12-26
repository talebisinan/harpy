import * as ui from "@harpy/ui";
import { elementGroups } from "../../ui/src/elements.ts";
import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { importsOf, type PageFiles } from "../src/page-files.ts";

const SEARCH = `
  import { findPageFiles } from ${JSON.stringify(join(import.meta.dir, "../src/page-files.ts"))};
  console.log(JSON.stringify(await findPageFiles([process.argv[1]])));
`;

/** The page code found for an app with a component package and one that builds on it. */
async function usedBy(files: Record<string, string>): Promise<readonly string[]> {
  return (await search(files)).code;
}

async function search(files: Record<string, string>): Promise<Pick<PageFiles, "code" | "styles">> {
  const directory = await mkdtemp(join(tmpdir(), "harpy-"));
  const packages = {
    "node_modules/parts/package.json": JSON.stringify({
      name: "parts", main: "index.js", harpy: { page: { Tabs: "./page/tabs.js", Menu: "./page/menu.js", Dialog: "./page/dialog.js", Alert: "./page/dialog.js" } },
    }),
    "node_modules/parts/index.js": "",
    "node_modules/kit/package.json": JSON.stringify({ name: "kit", main: "index.js", dependencies: { parts: "1" } }),
    "node_modules/kit/index.js": 'export * from "./inner.js";',
    "node_modules/kit/inner.js": 'import { Menu } from "parts";',
    "node_modules/other/package.json": JSON.stringify({ name: "other", main: "index.js" }),
    "node_modules/other/index.js": "not even code (",
  };
  try {
    for (const [path, source] of Object.entries({ ...packages, ...files })) await Bun.write(join(directory, path), source);
    // Bun remembers which folders exist, so a new folder needs a new process.
    const { code, styles }: PageFiles = await Bun.$`${process.execPath} -e ${SEARCH} ${join(directory, "main.ts")}`.json();
    return { code: code.map(path => basename(path, ".js")), styles: styles.map(path => basename(path)) };
  } finally {
    await rm(directory, { recursive: true });
  }
}

test("finds the components an app uses, wherever it imports them", async () => {
  expect(await usedBy({ "main.ts": 'import "./a.tsx"; import "./missing"; import "bun:sqlite";', "a.tsx": 'import { Tabs as T } from "parts"; import "./main.ts";' })).toEqual(["tabs"]);
  expect(await usedBy({ "main.ts": 'export { Alert } from "parts"; const later = import("./b.ts");', "b.ts": 'import { Dialog, Tabs } from "parts";' })).toEqual(["dialog", "tabs"]);
  expect(await usedBy({ "main.ts": 'import * as parts from "parts";' })).toEqual(["dialog", "menu", "tabs"]);
  expect(await usedBy({ "main.ts": 'import "kit"; import "other";' })).toEqual(["menu"]);
});

test("adds nothing for types and unknown names", async () => {
  expect(await usedBy({ "main.ts": 'import type { Tabs } from "parts"; import { type Menu, toString } from "parts";' })).toEqual([]);
  expect(importsOf("/a.ts", 'import type { A } from "a"; import { type B } from "b"; import "c";')).toEqual([{ from: "c", names: [] }]);
});

test("finds stylesheets in the order of the imports, wherever they are", async () => {
  const { styles, code } = await search({
    "main.ts": 'import "parts/look.css"; import "./a.ts"; import "./last.css"; import "./missing.css";',
    "a.ts": 'import { Tabs } from "parts"; import "./b.ts"; import "./a.css";', "b.ts": 'import "./b.css"; import "./a.css";',
    "a.css": "", "b.css": "", "last.css": "", "node_modules/parts/look.css": "",
  });
  expect(styles).toEqual(["look.css", "b.css", "a.css", "last.css"]);
  expect(code).toEqual(["tabs"]);
});

test("every component of @harpy/ui names its page code", async () => {
  const { harpy } = await import("../../ui/package.json");
  const plain = new Set(elementGroups.map(({ name }) => name));
  expect(Object.keys(harpy.page).sort()).toEqual(Object.keys(ui).filter(name => !plain.has(name)).sort());
  for (const path of Object.values(harpy.page)) {
    expect(await Bun.file(join(import.meta.dir, "../../ui", path)).text()).toContain("defineHost(");
  }
});
