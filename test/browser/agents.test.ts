import { serveApp } from "@harpy/bun";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { browserName, launchBrowser } from "./browser.ts";

const directory = new URL("../../examples/agents", import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser(["--enable-features=WebMCPTesting,WebMCP"]);
});
afterAll(() => browser?.close());

async function start() {
  const errors: unknown[] = [];
  const server = await serveApp({ directory, port: 0, onError: error => errors.push(error) });
  const context = await browser.newContext();
  const openPage = async () => {
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error));
    await page.goto(server.url.href);
    await page.locator("#orders ul").waitFor({ state: "attached" });
    return page;
  };
  const clients: Client[] = [];
  const connectAgent = async (name: string, pin?: string) => {
    const client = new Client({ name, version: "1.0.0" }, pin === undefined ? {} : { versionNegotiation: { mode: { pin } } });
    await client.connect(new StreamableHTTPClientTransport(new URL("/mcp", server.url)));
    clients.push(client);
    return {
      client,
      async use(tool: string, input: Record<string, unknown> = {}) {
        const { content, isError } = await client.callTool({ name: tool, arguments: input });
        const [first] = content as { text: string }[];
        return { failed: isError === true, ...JSON.parse(first!.text) };
      },
    };
  };
  return {
    server, errors, openPage, connectAgent,
    async [Symbol.asyncDispose]() {
      for (const client of clients) await client.close();
      await context.close();
      await server.stop(true);
    },
  };
}

type BrowserTool = { name: string; description: string };
declare global {
  /** WebMCP, which TypeScript does not know yet. */
  interface Document {
    modelContext: {
      registerTool(tool: object, options: object): Promise<void>;
      getTools(): Promise<BrowserTool[]>;
      executeTool(tool: BrowserTool, input: object): Promise<string>;
    };
  }
}

const toolNames = (page: Page) => page.evaluate(async () => (await document.modelContext.getTools()).map(tool => tool.name));
const useTool = async (page: Page, name: string, input: object = {}) =>
  JSON.parse(
    await page.evaluate(
      async ([name, input]) => {
        const tool = (await document.modelContext.getTools()).find(tool => tool.name === name)!;
        return document.modelContext.executeTool(tool, input);
      },
      [name, input] as const,
    ),
  );
const items = (page: Page) => page.locator("#basket li").allTextContents();
const orders = (page: Page) => page.locator("#orders .order").allTextContents();

// Only Chrome has WebMCP.
test.skipIf(browserName !== "chrome")("an agent in the browser and a person fill and order one basket", async () => {
  await using app = await start();
  const page = await app.openPage();
  // `waitForFunction` does not wait for asynchronous conditions.
  while ((await toolNames(page)).length < 7) await Bun.sleep(20);
  expect((await toolNames(page)).sort()).toEqual([
    "basket_addItem", "basket_clear", "basket_order", "orders_cancel", "orders_place", "read_basket", "read_orders",
  ]);

  await page.locator(".add").click();
  const added = await useTool(page, "basket_addItem", { id: "cake", name: "Cake" });
  expect(added).toMatchObject({ status: "done", state: [{ name: "Tea" }, { id: "cake", name: "Cake" }] });
  expect(await items(page)).toEqual(["Tea", "Cake"]);
  expect(await useTool(page, "basket_addItem", { id: "cake", name: "Cake" })).toEqual({
    status: "refused", reason: "The id cake is taken",
  });

  const ordering = useTool(page, "basket_order");
  const dialog = page.locator("dialog.harpy-approval");
  await dialog.waitFor();
  if (process.env["SCREENSHOT"]) await page.screenshot({ path: process.env["SCREENSHOT"] });
  expect(await dialog.textContent()).toContain('The agent "Browser agent" wants to change "basket"');
  // A script, such as an agent's extension, cannot say yes for the person.
  await dialog.getByText("Allow", { exact: true }).evaluate(button => (button as HTMLButtonElement).click());
  expect(await dialog.count()).toBe(1);
  await dialog.getByText("Allow", { exact: true }).click();
  expect(await ordering).toMatchObject({ status: "done", state: [] });
  // The order went from the browser to the server, and still says who is behind it.
  await page.waitForFunction(() => document.querySelector("#orders .order"));
  expect(await orders(page)).toEqual(["Tea, Cake, by Browser agent"]);
  expect(await dialog.count()).toBe(0);
  expect(app.errors).toEqual([]);
}, 20_000);

test("an agent without a browser shares the server feature with the people looking at it", async () => {
  await using app = await start();
  const agent = await app.connectAgent("Shopper 2.0");
  const { tools } = await agent.client.listTools();
  // Only server features can be reached, and refunds are for people.
  expect(tools.map(({ name }) => name).sort()).toEqual(["orders_cancel", "orders_place", "read_orders"]);

  const [first, second] = [await app.openPage(), await app.openPage()];
  expect(await agent.use("orders_place", { names: ["Bread"] })).toMatchObject({
    failed: false, status: "done", state: expect.arrayContaining([expect.objectContaining({ items: "Bread", placedBy: "Shopper 2.0" })]),
  });
  const { state } = await agent.use("orders_place", { names: ["Butter"] });
  const { id } = state.find((order: { items: string }) => order.items === "Bread");
  for (const page of [first, second]) await page.getByText("Bread, by Shopper 2.0").waitFor();

  const cancelling = agent.use("orders_cancel", { id });
  for (const page of [first, second]) await page.locator("dialog").waitFor();
  expect(await second.locator("dialog").textContent()).toContain('"Shopper 2.0"');
  await first.keyboard.press("Escape");
  expect(await cancelling).toMatchObject({ failed: true, status: "refused", reason: "A person did not allow this" });
  await second.locator("dialog").waitFor({ state: "detached" });

  const again = agent.use("orders_cancel", { id });
  await second.locator("dialog").getByText("Allow", { exact: true }).click();
  expect(await again).toMatchObject({ failed: false, status: "done" });
  await first.getByText("Bread, by Shopper 2.0").waitFor({ state: "detached" });
  expect(app.errors).toEqual([]);
}, 20_000);

test("without a person looking, an agent cannot do what needs one", async () => {
  await using app = await start();
  const agent = await app.connectAgent("Shopper");
  await agent.use("orders_place", { names: ["Milk"] });
  const { state } = await agent.use("orders_place", { names: ["Eggs"] });
  expect(await agent.use("orders_cancel", { id: state.at(-1).id })).toMatchObject({
    failed: true, reason: "No person was there to allow this",
  });
  expect(await agent.use("orders_place", { names: ["Rice"] })).toMatchObject({ status: "done" });
});

test("agents that speak the newest MCP version are known by name too", async () => {
  await using app = await start();
  const agent = await app.connectAgent("Modern", "2026-07-28");
  const { state } = await agent.use("orders_place", { names: ["Jam"] });
  expect(state.at(-1)).toMatchObject({ items: "Jam", placedBy: "Modern" });
});

test("the example agent places an order, and needs a person to cancel it", async () => {
  await using app = await start();
  const script = Bun.spawn([process.execPath, `${directory}/agent.ts`, app.server.url.href], { stdout: "pipe", stderr: "inherit" });
  const output = await new Response(script.stdout).text();
  expect(await script.exited).toBe(0);
  expect(output).toContain("Tools: orders_cancel, orders_place, read_orders\n");
  expect(output).toContain("orders_place: done\n");
  expect(output).toContain("orders_cancel: refused No person was there to allow this\n");
});

test("websites cannot act as an agent", async () => {
  await using app = await start();
  const url = new URL("/mcp", app.server.url);
  const call = (headers: Record<string, string>) => fetch(url, { method: "POST", headers, body: "{}" });
  expect((await call({ origin: "https://evil.example" })).status).toBe(403);
  expect((await call({ host: `evil.example:${app.server.port}` })).status).toBe(403);
});
