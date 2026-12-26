import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { cp, exists, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Browser, Page } from "playwright-core";
import { createApp } from "../../packages/create-harpy/src/create-app.ts";
import { launchBrowser } from "./browser.ts";

const root = join(import.meta.dir, "../..");
const harpy = join(root, "packages/bun/src/main.ts");
const canCompile = Bun.semver.satisfies(Bun.version, ">=1.5.0");
const forms = [
  { name: "a build", flags: [], command: [process.execPath, "serve.js"] },
  ...(canCompile ? [{ name: "a compiled build", flags: ["--compile"], command: ["./serve"] }] : []),
];
let browser: Browser;
beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

/** A folder far from this repository, so nothing in it can find the source files or their packages. */
async function emptyFolder() {
  const path = await mkdtemp(join(tmpdir(), "harpy-build-"));
  return { path, [Symbol.asyncDispose]: () => rm(path, { recursive: true }) };
}

async function build(entry: string, outdir: string, ...flags: string[]) {
  const { exitCode, stderr } = await Bun.$`${process.execPath} ${harpy} build ${entry} --outdir ${outdir} ${flags}`.quiet().nothrow();
  return { exitCode, problem: stderr.toString() };
}

/** Starts a server and waits until it says where it is. */
async function run(command: readonly string[], cwd: string) {
  const running = Bun.spawn([...command], {
    cwd, stdout: "pipe", stderr: "pipe", env: { ...process.env, PORT: "0" },
  });
  const problems = new Response(running.stderr).text();
  let output = "";
  let url: string | undefined;
  for await (const chunk of running.stdout) {
    output += new TextDecoder().decode(chunk);
    if ((url = /Open (\S+)/.exec(output)?.[1]) !== undefined) break;
  }
  if (url === undefined) throw new Error(`The server did not start: ${await problems}`);
  return {
    url,
    async [Symbol.asyncDispose]() {
      running.kill();
      await running.exited;
      expect(await problems).toBe("");
    },
  };
}

/** Adds "Water the plants" and waits until it is saved. Its own page shows it earlier than that. */
async function addTask(page: Page, url: string) {
  await page.goto(url);
  await page.getByLabel("New task").fill("Water the plants");
  await page.getByRole("button", { name: "Add" }).click();
  while (!(await (await fetch(url)).text()).includes("Water the plants")) await Bun.sleep(10);
}

test.each(forms)("$name has every place, the styles and nothing of the folder it came from", async ({ flags, command }) => {
  await using folder = await emptyFolder();
  expect((await build(join(import.meta.dir, "reload-app/serve.ts"), folder.path, ...flags)).exitCode).toBe(0);
  await using server = await run(command, folder.path);
  const html = await (await fetch(server.url)).text();
  expect(html).toContain("Count server: 0");
  expect(html).toContain("Count both: 0");
  expect(html).not.toContain("reload.js");

  const page = await browser.newPage();
  await page.goto(server.url);
  for (const place of ["background", "page", "server", "both"]) {
    await page.locator(`#${place} button`).click();
    await page.getByRole("button", { name: `Count ${place}: 1`, exact: true }).waitFor();
  }
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("h1")!).color)).toBe("rgb(255, 0, 0)");
  await page.close();
}, 20_000);

test.each(forms)("people and agents share the list of $name", async ({ flags, command }) => {
  await using folder = await emptyFolder();
  expect((await build(join(root, "examples/places/serve.ts"), folder.path, ...flags)).exitCode).toBe(0);
  await using server = await run(command, folder.path);
  const page = await browser.newPage();
  await page.goto(server.url);
  const agent = new Client({ name: "Planner", version: "1.0.0" });
  await agent.connect(new StreamableHTTPClientTransport(new URL("/mcp", server.url)));
  await agent.callTool({ name: "tasks_addTask", arguments: { id: crypto.randomUUID(), title: "From the agent" } });
  await page.locator("#tasks").getByText("From the agent").waitFor();
  await agent.close();
  await page.close();
}, 20_000);

test.skipIf(!canCompile)("a compiled app reads `.env` and keeps its data", async () => {
  await using folder = await emptyFolder();
  expect((await build(join(root, "packages/create-harpy/template/serve.ts"), folder.path, "--compile")).exitCode).toBe(0);
  await Bun.write(join(folder.path, ".env"), "DATABASE=mine.sqlite");
  const page = await browser.newPage();
  {
    await using server = await run(["./serve"], folder.path);
    await addTask(page, server.url);
  }
  expect(await exists(join(folder.path, "mine.sqlite"))).toBe(true);
  await using again = await run(["./serve"], folder.path);
  await page.goto(again.url);
  await page.getByRole("checkbox", { name: "Water the plants" }).waitFor();
  await page.close();
}, 60_000);

test("a new app builds, starts from the build, and keeps its data", async () => {
  await using folder = await emptyFolder();
  const directory = join(folder.path, "app");
  await createApp(directory);
  await Bun.$`bun run build`.cwd(directory).quiet();
  // Building runs none of the app's code, which would create the database.
  expect(await exists(join(directory, "tasks.sqlite"))).toBe(false);

  const elsewhere = join(folder.path, "server");
  await cp(join(directory, "dist"), join(elsewhere, "dist"), { recursive: true });
  const start = (await Bun.file(join(directory, "package.json")).json()).scripts.start as string;
  expect(start).toBe("bun dist/serve.js");
  const page = await browser.newPage();
  {
    await using server = await run([process.execPath, "dist/serve.js"], elsewhere);
    await addTask(page, server.url);
  }
  await using again = await run([process.execPath, "dist/serve.js"], elsewhere);
  await page.goto(again.url);
  await page.getByRole("checkbox", { name: "Water the plants" }).waitFor();
  await page.close();
}, 60_000);

test("building again replaces the last build and leaves other files alone", async () => {
  await using folder = await emptyFolder();
  // In here, the app finds the packages of this repository.
  const app = await mkdtemp(join(import.meta.dir, "build-app-"));
  try {
    await cp(join(import.meta.dir, "reload-app"), app, { recursive: true });
    await build(join(app, "serve.ts"), folder.path);
    await Bun.write(join(folder.path, "notes.txt"), "Mine");
    const before = await readdir(folder.path);
    const file = Bun.file(join(app, "server.feature.tsx"));
    await file.write((await file.text()).replace('name="server"', 'name="shared"'));
    await build(join(app, "serve.ts"), folder.path);
    const after = await readdir(folder.path);
    expect(after).toContain("notes.txt");
    expect(after).toHaveLength(before.length);
    expect(after).not.toEqual(before);

    await file.write("export const Broken = <<;");
    const broken = await build(join(app, "serve.ts"), folder.path);
    expect(broken.exitCode).toBe(1);
    expect(broken.problem).toContain("server.feature.tsx");
    expect(await readdir(folder.path)).toEqual(after);
  } finally {
    await rm(app, { recursive: true });
  }
}, 20_000);

test("a problem with the build says what to do", async () => {
  await using folder = await emptyFolder();
  const problemOf = async (entry: string) => (await build(join(folder.path, entry), folder.path)).problem;
  expect(await problemOf("serve.ts")).toContain("Name the file that calls `serveApp`");
  await Bun.write(join(folder.path, "serve.ts"), "");
  expect(await problemOf("serve.ts")).toContain("There is no index.html next to serve.ts");
  await Bun.write(join(folder.path, "index.html"), "");
  expect(await problemOf("serve.ts")).toContain("does not call `serveApp`");
  if (!canCompile) {
    expect((await build(join(folder.path, "serve.ts"), folder.path, "--compile")).problem).toContain("needs Bun 1.5.0 or later");
  }
}, 20_000);
