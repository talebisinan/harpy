import { afterAll, beforeAll, expect, test } from "bun:test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { serveApp } from "@harpy/bun";
import type { Browser, Page } from "playwright-core";
import { tasksOf } from "../../examples/tasks/task-repository.ts";
import { launchBrowser } from "./browser.ts";

const directory = new URL("../../examples/tasks", import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
}, 20_000);
afterAll(() => browser?.close());

async function start(id: string) {
  const errors: unknown[] = [];
  const server = await serveApp({ directory, port: 0, authenticate: () => ({ id }), onError: error => errors.push(error) });
  return {
    server, errors,
    async open(): Promise<Page> {
      const page = await browser.newPage();
      page.on("pageerror", error => errors.push(error));
      await page.goto(server.url.href);
      await page.locator("form").waitFor();
      return page;
    },
    async add(page: Page, title: string) {
      await page.getByLabel("New task").fill(title);
      await page.getByRole("button", { name: "Add" }).click();
      await page.locator("li", { hasText: title }).waitFor();
      await eventually(() => page.getByLabel("New task").inputValue(), "");
    },
    async [Symbol.asyncDispose]() {
      await server.stop(true);
    },
  };
}

const stored = (id: string) => tasksOf(id).load();
async function eventually(read: () => unknown, expected: unknown) {
  const deadline = Date.now() + 2500;
  while (!Bun.deepEquals(await read(), expected) && Date.now() < deadline) await Bun.sleep(10);
  expect(await read()).toEqual(expected);
}

test("a person adds, changes and removes tasks, which end up in the database", async () => {
  await using app = await start("ann");
  const [page, other] = [await app.open(), await app.open()];
  await app.add(page, "Buy tea");
  await app.add(page, "Call Bo");
  await other.getByLabel("Done: Buy tea").click();
  await page.waitForFunction(() => document.querySelector<HTMLInputElement>("li input")!.checked);
  await page.locator("li", { hasText: "Call Bo" }).getByRole("button").click();
  await eventually(() => other.locator("li").count(), 1);
  await eventually(async () => (await stored("ann")).map(({ title, done }) => [title, done]), [["Buy tea", true]]);
  expect(await stored("ben")).toEqual([]);
  // Rules of the schema are answered in place.
  await page.getByRole("button", { name: "Add" }).click();
  await eventually(() => page.getByRole("alert").textContent(), "Say what to do");
  expect(app.errors).toEqual([]);
}, 20_000);

test("an agent uses the same actions, and a person allows it to remove", async () => {
  await using app = await start("cy");
  const page = await app.open();
  const agent = new Client({ name: "planner", version: "1" });
  await agent.connect(new StreamableHTTPClientTransport(new URL("/mcp", app.server.url)));
  const { tools } = await agent.listTools();
  expect(tools.map(({ name }) => name).filter(name => name.startsWith("tasks_")).sort()).toEqual(["tasks_add", "tasks_remove", "tasks_update"]);
  await agent.callTool({ name: "tasks_add", arguments: { id: "t1", title: "From the agent" } });
  await agent.callTool({ name: "tasks_update", arguments: { id: "t1", note: "soon" } });
  await eventually(() => page.locator(".note").inputValue(), "soon");
  const removing = agent.callTool({ name: "tasks_remove", arguments: { id: "t1" } });
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  await removing;
  await eventually(() => page.locator("li").count(), 0);
  await eventually(() => stored("cy"), []);
  await agent.close();
  expect(app.errors).toEqual([]);
}, 20_000);

test("nothing about the database reaches the browser", async () => {
  await using app = await start("dee");
  const html = await (await fetch(app.server.url)).text();
  const scripts = await Promise.all(["page", "worker"].map(name => fetch(new URL(`/harpy/${name}.js`, app.server.url)).then(response => response.text())));
  expect(scripts[1]).toContain("Finish something first");
  for (const code of [html, ...scripts]) for (const secret of ["CREATE TABLE", "INSERT INTO", "WHERE", "sqlite"]) expect([secret, code.includes(secret)]).toEqual([secret, false]);
}, 20_000);
