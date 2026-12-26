import { afterAll, beforeAll, expect, test } from "bun:test";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Browser, Page } from "playwright-core";
import { createApp } from "../../packages/create-harpy/src/create-app.ts";
import { launchBrowser } from "./browser.ts";

const root = join(import.meta.dir, "../..");
const PLACES = ["background", "page", "server", "both"];
let browser: Browser;
beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

/** Runs an app as a developer does, with files that can be changed. */
async function develop(directory: string, workingDirectory: string) {
  const running = Bun.spawn([process.execPath, "--hot", join(directory, "serve.ts")], {
    cwd: workingDirectory, stdout: "pipe", stderr: "ignore", env: { ...process.env, PORT: "0", DATABASE: ":memory:" },
  });
  const address = Promise.withResolvers<string>();
  void running.stdout.pipeTo(new WritableStream({
    write(chunk) {
      const found = /Open (\S+)/.exec(new TextDecoder().decode(chunk));
      if (found !== null) address.resolve(found[1]!);
    },
  }));
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await page.goto(await address.promise);
  return {
    page,
    write: (name: string, text: string) => Bun.write(join(directory, name), text),
    async edit(name: string, before: string, after: string) {
      const file = Bun.file(join(directory, name));
      const text = await file.text();
      expect(text).toContain(before);
      await file.write(text.replace(before, () => after));
    },
    async [Symbol.asyncDispose]() {
      await page.close();
      running.kill();
      await running.exited;
      await rm(directory, { recursive: true });
    },
  };
}

/** `prepare` changes the files before the app starts. */
async function start(prepare: (directory: string) => unknown = () => {}) {
  // In here, the app finds the packages of this repository.
  const directory = await mkdtemp(join(import.meta.dir, "reload-app-"));
  await cp(join(import.meta.dir, "reload-app"), directory, { recursive: true });
  await prepare(directory);
  return develop(directory, root);
}

const shows = (page: Page, text: string) => page.getByRole("button", { name: text, exact: true }).waitFor();
const problem = (page: Page) => page.getByRole("alert").getByText("The code has a problem");

/** Presses every counter twice and marks the page, to see later whether it is still the same. */
async function use(page: Page) {
  for (const place of PLACES) {
    await page.locator(`#${place} button`).click();
    await page.locator(`#${place} button`).click();
    await shows(page, `Count ${place}: 2`);
  }
  await page.evaluate(() => { document.title = "Not loaded again"; });
}
const isSamePage = async (page: Page) => (await page.title()) === "Not loaded again";
/** What a view shows of the background and the page counters, which it follows from another feature. */
const totals = (page: Page, total: number) => page.getByText(`Total: ${total}`, { exact: true }).waitFor();

test("a saved change shows in every place, with the state from before", async () => {
  await using app = await start();
  const { page } = app;
  await use(page);
  await page.evaluate(() => scrollTo(0, 700));
  for (const [file, before, after] of [["label.ts", "Count", "Number"], ["counter.tsx", "{name}:", "{name} is"]] as const) {
    await app.edit(file, before, after);
    for (const place of PLACES) await shows(page, `Number ${place}${file === "label.ts" ? ":" : " is"} 2`);
    await totals(page, 4);
    expect(await page.evaluate(() => Math.round(scrollY))).toBe(700);
  }
  await page.reload();
  await shows(page, "Number background is 0");
  await totals(page, 0);
  await shows(page, "Number server is 2");
}, 20_000);

test("changes of styles and of server features leave the page as it is", async () => {
  await using app = await start();
  const { page } = app;
  await use(page);
  await app.edit("look.css", "255, 0, 0", "0, 0, 255");
  await page.waitForFunction(() => getComputedStyle(document.querySelector("h1")!).color === "rgb(0, 0, 255)");
  await app.edit("server.feature.tsx", 'name="server"', 'name="shared"');
  await shows(page, "Count shared: 2");
  await page.locator("#shared button").click();
  await shows(page, "Count shared: 3");
  expect(await isSamePage(page)).toBe(true);
}, 20_000);

test("a state starts over once it may not fit the code any more", async () => {
  await using app = await start();
  const { page } = app;
  await use(page);
  await app.edit("background.feature.tsx", ".state(0)", ".state(10)");
  await shows(page, "Count background: 10");
  await totals(page, 12);
  await app.edit("server.feature.tsx", "z.number()", "z.number().max(5)");
  await shows(page, "Count server: 0");
  await shows(page, "Count page: 2");
}, 20_000);

test("a problem in the code shows on the page until it is solved", async () => {
  await using app = await start(directory => Bun.write(join(directory, "label.ts"), "export const LABEL = ;"));
  const { page } = app;
  await problem(page).waitFor();
  expect(await page.getByRole("alert").innerText()).toContain("label.ts:1");
  await app.write("label.ts", 'export const LABEL = "Count";');
  await use(page);
  for (const file of ["background.feature.tsx", "server.feature.tsx"]) {
    await app.edit(file, "<Counter", "<<Counter");
    await problem(page).waitFor();
    expect(await isSamePage(page)).toBe(true);
    await app.edit(file, "<<Counter", "<Counter");
    await problem(page).waitFor({ state: "detached" });
  }
  await shows(page, "Count server: 2");
}, 20_000);

test("new files and folders become part of the app", async () => {
  await using app = await start();
  const { page } = app;
  await use(page);
  const feature = await Bun.file(join(import.meta.dir, "reload-app/server.feature.tsx")).text();
  await app.write("more/things/word.ts", 'export const word = "extra";');
  await app.write(
    "more/things/extra.feature.tsx",
    `import { word } from "./word.ts";\n${feature.replace('"server"', '"extra"').replace('"server"', '{word}').replaceAll("./counter", "../../counter").replace("./look", "../../look").replace("const Server", "const Extra")}`,
  );
  await app.edit("index.html", 'data-harpy-feature="both"', 'data-harpy-feature="extra"');
  await shows(page, "Count extra: 0");
  await app.edit("more/things/word.ts", "extra", "special");
  await shows(page, "Count special: 0");
  await shows(page, "Count background: 2");
}, 20_000);

test("a new app from the starter works and reloads", async () => {
  const directory = join(await mkdtemp(join(tmpdir(), "harpy-")), "My tasks");
  await createApp(directory);
  await using app = await develop(directory, directory);
  const { page } = app;
  await page.getByLabel("New task").fill("Water the plants");
  await page.getByRole("button", { name: "Add" }).click();
  await page.getByRole("checkbox", { name: "Water the plants" }).check();
  await app.edit("tasks/tasks.feature.tsx", "<h1>Tasks</h1>", "<h1>To do</h1>");
  await page.getByRole("heading", { name: "To do" }).waitFor();
  const { exitCode } = await Bun.$`bun run typecheck`.cwd(directory).quiet().nothrow();
  expect(exitCode).toBe(0);
}, 60_000);
