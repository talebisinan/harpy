import { afterAll, beforeAll, expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { cp, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dir, "../..");
let out: string;
let files: string[];

beforeAll(async () => {
  out = join(await mkdtemp(join(tmpdir(), "harpy-site-")), "dist");
  const built = Bun.spawnSync([process.execPath, join(root, "site/build.ts"), out], { stderr: "pipe" });
  if (built.exitCode !== 0) throw new Error(String(built.stderr));
  files = readdirSync(out, { recursive: true, encoding: "utf8" });
}, 60_000);
afterAll(() => rm(dirname(out), { recursive: true, force: true }));

test("`bun run test` runs no browser test", async () => {
  const { scripts } = await Bun.file(join(root, "package.json")).json();
  // `bun test` takes each of these for a part of a file's path, not for a folder.
  const filters: string[] = scripts.test.replace("bun test ", "").split(" ");
  const browserTests = readdirSync(join(root, "test/browser")).filter(name => name.endsWith(".test.ts"));
  expect(browserTests.map(name => `test/browser/${name}`).filter(path => filters.some(filter => path.includes(filter)))).toEqual([]);
});

test("has a page for every guide", () => {
  for (const name of readdirSync(join(root, "docs"))) {
    if (name.endsWith(".md")) expect(files).toContain(`docs/${name === "README.md" ? "index" : name.slice(0, -3)}.html`);
  }
});

test("links and loads only what is there, with addresses that work under any path", async () => {
  const pages = files.filter(name => name.endsWith(".html") && name !== "showcase/components.html");
  expect(pages.length).toBeGreaterThan(20);
  for (const name of pages) {
    const found: string[] = [];
    // Unlike a regular expression, this does not take addresses in shown code for real ones.
    const collect = (attribute: string) => ({ element: (element: HTMLRewriterTypes.Element) => void found.push(element.getAttribute(attribute)!) });
    new HTMLRewriter().on("[href]", collect("href")).on("[src]", collect("src")).transform(await Bun.file(join(out, name)).text());
    for (const address of found) {
      if (/^(https?|mailto):/.test(address)) continue;
      expect(address, name).not.toStartWith("/");
      const [path = ""] = address.split("#");
      if (path !== "") expect(existsSync(join(out, dirname(name), path)), `${name}: ${address}`).toBe(true);
    }
  }
});

test("shows the code of the agent example and of a server feature", async () => {
  const showcase = await Bun.file(join(out, "showcase/index.html")).text();
  expect(showcase).toContain("orders_cancel");
  expect(showcase).toContain("StreamableHTTPClientTransport");
  expect(showcase).toContain("executeTool");
  expect(showcase).toContain("runOn.server");
  expect(showcase).toContain("serveApp");
});

test("shows Moradon serving an app, and what that leaves out", async () => {
  const showcase = await Bun.file(join(out, "showcase/index.html")).text();
  expect(showcase).toContain("handleRequests");
  expect(showcase).toContain("moradon");
  expect(showcase).toContain("still need <code>serveApp</code>");
});

test("builds that run at the same time leave a whole site, and nothing beside it", async () => {
  const folder = await mkdtemp(join(tmpdir(), "harpy-site-"));
  const build = () => Bun.spawn([process.execPath, join(root, "site/build.ts"), join(folder, "dist")], { stdout: "ignore", stderr: "inherit" }).exited;
  expect(await Promise.all([build(), build(), build()])).toEqual([0, 0, 0]);
  expect(await build()).toBe(0);
  expect(readdirSync(folder)).toEqual(["dist"]);
  expect(readdirSync(join(folder, "dist"), { recursive: true }).length).toBe(files.length);
  await rm(folder, { recursive: true, force: true });
}, 60_000);

test("copies the images of the documents, and refuses one that is missing", async () => {
  // A copy of the repository, so that the documents can get images.
  const copy = await mkdtemp(join(tmpdir(), "harpy-repository-"));
  await cp(root, copy, { recursive: true, filter: source => !/\/(node_modules|dist|\.ronark)$/.test(source) });
  for (const folder of [".", ...readdirSync(join(root, "packages")).map(name => `packages/${name}`)]) {
    const modules = join(root, folder, "node_modules");
    if (existsSync(modules)) await symlink(modules, join(copy, folder, "node_modules"));
  }
  const build = () => Bun.spawnSync([process.execPath, join(copy, "site/build.ts"), join(copy, "out")], { stderr: "pipe" });
  const readme = await Bun.file(join(copy, "docs/README.md")).text();
  await Bun.write(join(copy, "docs/images/a b.svg"), "<svg/>");
  await Bun.write(join(copy, "docs/README.md"), `${readme}\n![One](images/a%20b.svg)\n<img src="/site/ada.svg" alt="Two">\n`);

  const start = await Bun.file(join(copy, "README.md")).text();
  await Bun.write(join(copy, "README.md"), `${start}\n![Three](site/ada.svg)\n<img src="./site/ada.svg" srcset="site/ada.svg 2x" alt="Four">\n`);

  expect(build().exitCode).toBe(0);
  // The start page is at the root of the site.
  const home = await Bun.file(join(copy, "out/index.html")).text();
  expect(home).toContain('<img src="site/ada.svg" alt="Three"');
  expect(home).toContain('<img src="site/ada.svg" srcset="site/ada.svg 2x" alt="Four">');
  const page = await Bun.file(join(copy, "out/docs/index.html")).text();
  expect(page).toContain('src="../docs/images/a%20b.svg"');
  expect(page).toContain('src="../site/ada.svg"');
  expect(existsSync(join(copy, "out/docs/images/a b.svg"))).toBe(true);
  expect(existsSync(join(copy, "out/site/ada.svg"))).toBe(true);

  await Bun.write(join(copy, "docs/README.md"), `${readme}\n![Gone](gone.png)\n`);
  const failed = build();
  expect(failed.exitCode).not.toBe(0);
  expect(String(failed.stderr)).toContain("there is no image gone.png");
  await rm(copy, { recursive: true, force: true });
}, 60_000);

test("refuses to empty a folder that it did not make", () => {
  const built = Bun.spawnSync([process.execPath, join(root, "site/build.ts"), join(root, "docs")], { stderr: "pipe" });
  expect(built.exitCode).not.toBe(0);
  expect(existsSync(join(root, "docs/README.md"))).toBe(true);
}, 60_000);
