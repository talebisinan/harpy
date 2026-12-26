import { serveApp, type ServeOptions } from "@harpy/bun";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { cp, rm } from "node:fs/promises";
import type { Browser, Page } from "playwright-core";
import { startSlowNetwork } from "./slow-network.ts";
import { launchBrowser } from "./browser.ts";

const examples = new URL("../../examples/", import.meta.url).pathname;
const directory = `${examples}places`;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

async function start(options: Partial<ServeOptions> = {}) {
  const errors: unknown[] = [];
  const server = await serveApp({ directory, port: 0, onError: error => errors.push(error), ...options });
  const network = startSlowNetwork(server.port!);
  const context = await browser.newContext();
  const openPage = async (url = network.url) => {
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error));
    await page.goto(url);
    await page.locator("#tasks ul").waitFor({ state: "attached" });
    return page;
  };
  return {
    server, network, errors, openPage,
    async [Symbol.asyncDispose]() {
      await context.close();
      network[Symbol.dispose]();
      await server.stop(true);
    },
  };
}

async function addTask(page: Page, title: string) {
  await page.locator("#task-form input").fill(title);
  await page.locator("#task-form input").press("Enter");
}

/** The time between a click and the change on the page, measured inside the page. */
const timeToFinish = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>(resolve => {
        const list = document.querySelector("#tasks ul")!;
        const started = performance.now();
        new MutationObserver(() => resolve(performance.now() - started)).observe(list, { childList: true });
        list.querySelector("button")!.click();
      }),
  );

test("clicks do not wait for the network, and everybody ends up with the same list", async () => {
  await using app = await start();
  const [near, far] = [await app.openPage(app.server.url.href), await app.openPage()];
  await addTask(near, "Water plants");
  await addTask(near, "Feed cat");
  await far.getByText("Feed cat").waitFor();

  app.network.setRoundTrip(1000);
  const waited = await timeToFinish(far);
  if (process.env["TIMES"]) console.log(`runOn.both click: ${waited.toFixed(1)} ms with a 1000 ms round trip`);
  expect(waited).toBeLessThan(200);
  expect(await near.locator("#tasks li").count()).toBe(2);
  await near.getByText("Water plants").waitFor({ state: "detached" });
  await addTask(near, "Buy milk");
  await far.getByText("Buy milk").waitFor();
  expect(await far.locator("#tasks .title").allTextContents()).toEqual(["Feed cat", "Buy milk"]);
  expect(app.errors).toEqual([]);
}, 20_000);

test("changes made offline survive, even when the server has forgotten the page", async () => {
  await using app = await start({ timeouts: { disconnect: 50 } });
  const [online, offline] = [await app.openPage(app.server.url.href), await app.openPage()];
  await addTask(online, "First");
  await offline.getByText("First").waitFor();
  app.network.goDown();
  await offline.locator("#tasks[data-harpy-offline]").waitFor({ state: "attached" });
  await offline.locator("#tasks button").click();
  await offline.getByText("First").waitFor({ state: "detached" });
  await addTask(online, "Second");
  await Bun.sleep(200);
  expect(await online.locator("#tasks .title").allTextContents()).toEqual(["First", "Second"]);

  app.network.comeBack();
  await online.getByText("First").waitFor({ state: "detached" });
  await offline.getByText("Second").waitFor();
  await offline.locator("#tasks[data-harpy-offline]").waitFor({ state: "detached" });
  expect(await offline.locator("#tasks .title").allTextContents()).toEqual(["Second"]);
  expect(app.errors).toEqual([]);
}, 20_000);

test("the browser gets the rules but not the database, and only the word changes the place", async () => {
  await using app = await start();
  const load = async (path: string) => (await fetch(new URL(path, app.server.url))).text();
  const worker = await load("/harpy/worker.js");
  expect(worker).toContain("This task is already done");
  for (const secret of ["INSERT", "CREATE TABLE", "TASKS_DB", "bun:sqlite"]) expect(worker).not.toContain(secret);

  const copy = `${examples}places-${crypto.randomUUID()}`;
  try {
    await cp(directory, copy, { recursive: true });
    const file = Bun.file(`${copy}/tasks.feature.tsx`);
    await Bun.write(file, (await file.text()).replace("runOn.both(", "runOn.server("));
    await using onServer = await start({ directory: copy });
    const [first, second] = [await onServer.openPage(), await onServer.openPage()];
    await addTask(first, "Same code");
    await second.getByText("Same code").waitFor();
    await second.locator("#tasks button").click();
    await first.getByText("Same code").waitFor({ state: "detached" });
    expect(onServer.errors).toEqual([]);
  } finally {
    await rm(copy, { recursive: true, force: true });
  }
}, 20_000);

test("an agent without a browser changes the list that people see", async () => {
  await using app = await start();
  const page = await app.openPage();
  const agent = new Client({ name: "Planner", version: "1.0.0" });
  await agent.connect(new StreamableHTTPClientTransport(new URL("/mcp", app.server.url)));
  await agent.callTool({ name: "tasks_addTask", arguments: { id: crypto.randomUUID(), title: "From the agent" } });
  await page.getByText("From the agent").waitFor();
  await page.locator("#tasks button").click();
  await page.getByText("From the agent").waitFor({ state: "detached" });
  const readTasks = async () => {
    const { content } = await agent.callTool({ name: "read_tasks", arguments: {} });
    return JSON.parse((content as { text: string }[])[0]!.text) as unknown[];
  };
  for (let tries = 0; (await readTasks()).length > 0; tries++) {
    if (tries > 50) throw new Error("The agent still sees the finished task");
    await Bun.sleep(10);
  }
  await agent.close();
  expect(app.errors).toEqual([]);
}, 20_000);
