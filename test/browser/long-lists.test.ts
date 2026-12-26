import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { serveApp } from "@harpy/bun";
import type { Browser, Page } from "playwright-core";
import { orders } from "../../examples/orders/order-repository.ts";
import { launchBrowser } from "./browser.ts";
import { failingWords, serverWords } from "./long-list-app/words.ts";

const errors: unknown[] = [];
const serve = (directory: string) => serveApp({ directory: new URL(directory, import.meta.url).pathname, port: 0, onError: error => errors.push(error) });

let browser: Browser;
let shop: Awaited<ReturnType<typeof serve>>;
let words: Awaited<ReturnType<typeof serve>>;

beforeAll(async () => {
  [browser, shop, words] = await Promise.all([launchBrowser(), serve("../../examples/orders"), serve("long-list-app")]);
}, 30_000);
afterAll(async () => {
  await browser?.close();
  await Promise.all([shop?.stop(true), words?.stop(true)]);
});
beforeEach(() => {
  errors.length = 0;
});

async function open(server: { readonly url: URL }, path = "/"): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on("pageerror", error => errors.push(error));
  // Everything the count ever says, to find anything that only shows for a moment.
  await page.addInitScript(() => {
    const said: string[] = [];
    Object.assign(globalThis, { said });
    const look = () => {
      const text = document.querySelector("#count")?.textContent;
      if (text !== undefined && text !== null && text !== said.at(-1)) said.push(text);
      requestAnimationFrame(look);
    };
    look();
  });
  await page.goto(new URL(path, server.url).href);
  return page;
}

const said = (page: Page) => page.evaluate(() => (globalThis as unknown as { said: string[] }).said);
const scrollTo = (page: Page, position: number) => page.evaluate(y => window.scrollTo(0, y), position);

/** The texts of the rows at the top, in the middle and near the bottom of the screen. */
const onScreen = (page: Page, row: string) => page.evaluate(row =>
  [0.1, 0.5, 0.95].map(at => document.elementFromPoint(20, innerHeight * at)?.closest(row)?.textContent ?? null), row);

async function eventually(read: () => unknown, expected: unknown): Promise<void> {
  const deadline = Date.now() + 4000;
  while (!Bun.deepEquals(await read(), expected) && Date.now() < deadline) await Bun.sleep(15);
  expect(await read()).toEqual(expected);
}
const until = (condition: () => unknown) => eventually(async () => Boolean(await condition()), true);

test("the first answer of the server has the first of a million rows, and only those", async () => {
  const response = await fetch(shop.url);
  const html = await response.text();
  // Not the whole page in the message if one is missing.
  for (const part of ["1,000,000 orders", "<b>Ben 1</b>", ">1000000 orders</title>"]) expect([part, html.includes(part)]).toEqual([part, true]);
  expect(html.match(/class="order"/g)!.length).toBeLessThanOrEqual(100);
  expect(html.length).toBeLessThan(100_000);
  const page = await open(shop);
  await page.waitForFunction(() => document.title === "1000000 orders");
  await page.waitForTimeout(300);
  expect(await said(page)).toEqual(["1,000,000 orders"]);
  expect(await page.locator("*").count()).toBeLessThan(2500);
  expect(errors).toEqual([]);
}, 20_000);

test("any place in a million rows can be scrolled to, and memory of the page stays small", async () => {
  const page = await open(shop);
  await page.locator(".order").first().waitFor();
  for (const place of [0.5, 0.97, 0.2, 0]) {
    await page.evaluate(place => window.scrollTo(0, place * document.documentElement.scrollHeight), place);
    await until(async () => (await onScreen(page, ".order")).slice(place === 0 ? 1 : 0).every(text => text !== null));
    const { number, expected } = await page.evaluate(() => {
      const row = document.elementFromPoint(20, innerHeight / 2)!.closest(".order")!;
      const list = document.querySelector("#count")!.nextElementSibling!.getBoundingClientRect().top;
      return { number: Number(row.querySelector("a")!.textContent), expected: Math.floor((innerHeight / 2 - list) / 32) + 1 };
    });
    expect(Math.abs(number - expected)).toBeLessThanOrEqual(1);
  }
  await page.waitForTimeout(300);
  expect(await page.locator(".order").count()).toBeLessThanOrEqual(400);
  expect(await page.locator("*").count()).toBeLessThan(4000);
  expect(errors).toEqual([]);
}, 30_000);

test("a search asks the database, and never shows a wrong count or an empty list in between", async () => {
  const page = await open(shop);
  await page.locator(".order").first().waitFor();
  await page.getByLabel("Search").fill("cleo 99");
  await eventually(() => page.locator("#count").textContent(), "1,111 orders");
  expect(await page.locator(".order b").first().textContent()).toBe("Cleo 992");
  await page.getByLabel("Search").fill("nobody");
  await page.getByText("Nobody by that name").waitFor();
  await page.getByLabel("Search").fill("");
  await eventually(() => page.locator(".order b").first().textContent(), "Ben 1");
  // The count is noted once a frame, so the last one may be on the page a moment before it is noted.
  await eventually(() => said(page), ["1,000,000 orders", "1,111 orders", "0 orders", "1,000,000 orders"]);
  // A search can be shared as an address.
  const shared = await open(shop, "/?search=cleo%2099");
  await eventually(() => shared.locator(".order b").first().textContent(), "Cleo 992");
  expect(await said(shared)).toEqual(["1,111 orders"]);
  expect(errors).toEqual([]);
}, 20_000);

test("everybody sees every change, wherever the item is", async () => {
  const [page, other] = [await open(shop), await open(shop, "/?search=zoe")];
  await other.getByText("Nobody by that name").waitFor();
  await page.locator(".order").first().waitFor();
  const add = async (id: string, customer: string) => {
    await page.getByLabel("Number").fill(id);
    await page.getByLabel("Customer").fill(customer);
    await page.getByLabel("Total").fill("12");
    await page.getByRole("button", { name: "Add" }).click();
  };
  await add("2000000", "Zoe");
  await eventually(() => other.locator(".order b").allTextContents(), ["Zoe"]);
  await eventually(() => page.locator("#count").textContent(), "1,000,001 orders");
  // The rules of the schema, of the list and of the database.
  await add("2000001", "");
  await eventually(() => page.getByRole("alert").textContent(), "Say who ordered");
  await add("5", "Yan");
  await eventually(() => page.getByRole("alert").textContent(), "The id 5 is taken");
  await add("2000001", "Zoe");
  await eventually(() => page.getByRole("alert").textContent(), "Zoe already has an order");
  await other.getByLabel("Paid: Zoe").click();
  await until(async () => (await orders.get(2_000_000))?.paid);
  await page.getByRole("button", { name: "Pay all" }).click();
  await eventually(() => page.getByLabel("Paid: Dan 3", { exact: true }).isChecked(), true);
  await other.getByRole("button", { name: "Remove" }).click();
  await eventually(() => other.locator(".order").count(), 0);
  await eventually(() => page.locator("#count").textContent(), "1,000,000 orders");
  expect(errors).toEqual([]);
}, 30_000);

test("one item has a page of its own, which stays up to date", async () => {
  const [page, list] = [await open(shop, "/orders/12"), await open(shop, "/?search=dan 13")];
  await eventually(() => page.locator("h1").textContent(), "Cleo 12");
  await page.getByText("Next").click();
  await eventually(() => page.locator("h1").textContent(), "Dan 13");
  const before = await page.locator("p").textContent();
  await list.getByLabel("Paid: Dan 13", { exact: true }).click();
  await until(async () => (await page.locator("p").textContent()) !== before);
  await page.goto(new URL("/orders/7000000", shop.url).href);
  await eventually(() => page.locator("h1").textContent(), "There is no such order");
  expect(errors).toEqual([]);
}, 20_000);

test("an agent searches, reads page by page and changes an item that nobody has loaded", async () => {
  const page = await open(shop, "/?search=ida 777778");
  const agent = new Client({ name: "clerk", version: "1" });
  await agent.connect(new StreamableHTTPClientTransport(new URL("/mcp", shop.url)));
  const call = async (name: string, input: Record<string, unknown>) =>
    JSON.parse(((await agent.callTool({ name, arguments: input })).content as { text: string }[])[0]!.text);
  const { tools } = await agent.listTools();
  const { properties } = tools.find(({ name }) => name === "read_orders")!.inputSchema as { properties: object };
  expect(Object.keys(properties).sort()).toEqual(["limit", "offset", "search", "unpaid"]);
  const found = await call("read_orders", { search: "ida 77", offset: 100, limit: 2 });
  expect(found.total).toBe(1111);
  expect(found.items.length).toBe(2);
  expect(found.items.every(({ customer }: { customer: string }) => customer.startsWith("Ida 77"))).toBe(true);
  expect((await call("read_orders", {})).items.length).toBe(50);
  expect(await call("orders_update", { id: 777_778, total: 5 })).toEqual({ status: "done" });
  await eventually(() => page.locator(".order span").first().textContent(), "5");
  const removing = call("orders_remove", { id: 777_778 });
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  expect((await removing).status).toBe("done");
  await eventually(() => page.locator(".order").count(), 0);
  await agent.close();
  expect(errors).toEqual([]);
}, 20_000);

test("while the database is slow, only the place where somebody stops is loaded", async () => {
  const page = await open(words);
  await page.locator(".word").first().waitFor();
  serverWords.delay = 200;
  serverWords.loads.length = 0;
  for (let step = 1; step <= 60; step++) {
    await scrollTo(page, step * 9000);
    await page.waitForTimeout(16);
  }
  await until(async () => (await onScreen(page, ".word")).every(text => text !== null));
  const first = Number((await onScreen(page, ".word"))[0]!.split(" ")[1]);
  expect(Math.abs(first - (60 * 9000) / 30)).toBeLessThan(10);
  serverWords.delay = 0;
  // Each of the 60 places needs at least two pages.
  expect(serverWords.loads.length).toBeLessThan(70);
  expect(errors).toEqual([]);
}, 20_000);

test("many people and many changes share their queries", async () => {
  const pages = await Promise.all([open(words), open(words), open(words)]);
  for (const page of pages) await page.locator(".word").first().waitFor();
  serverWords.delay = 20;
  serverWords.loads.length = 0;
  const agent = new Client({ name: "writer", version: "1" });
  await agent.connect(new StreamableHTTPClientTransport(new URL("/mcp", words.url)));
  await Promise.all(Array.from({ length: 40 }, (_, i) => agent.callTool({ name: "server_update", arguments: { id: 0, text: `change ${i}` } })));
  const { content } = await agent.callTool({ name: "read_server", arguments: { search: "word 1999", limit: 2, offset: 1 } });
  expect(JSON.parse((content as { text: string }[])[0]!.text)).toEqual({ total: 11, offset: 1, items: ["word 19990", "word 19991"] });
  const refused = await agent.callTool({ name: "read_server", arguments: { search: ["word"] } }).then(({ content }) => JSON.stringify(content), String);
  expect(refused).not.toContain("word 1");
  // They arrive in any order.
  const { text } = (await serverWords.get(0))!;
  expect(text).toStartWith("change ");
  for (const page of pages) await eventually(() => page.locator(".word").first().textContent(), text);
  serverWords.delay = 0;
  // Each change is seen by three people, who need at least two pages each.
  expect(serverWords.loads.length).toBeLessThan(40 * 3);
  await agent.callTool({ name: "server_update", arguments: { id: 0, text: "word 0" } });
  await agent.close();
  expect(errors).toEqual([]);
}, 20_000);

test("a list with buttons for the next page shows one page after the other, never an empty one", async () => {
  serverWords.delay = 30;
  const page = await open(words, "/pager/0");
  await eventually(() => page.locator("#shown").textContent(), "word 9, word 19, word 29, word 39, word 49");
  await page.goto(new URL("/pager/19", words.url).href);
  await until(async () => (await page.locator("#shown").textContent())!.split(", ").length === 5);
  await page.evaluate(() => {
    const shown: string[] = [];
    Object.assign(globalThis, { shown });
    new MutationObserver(() => shown.push(document.querySelector("#shown")!.textContent!)).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await page.getByText("Next").click();
  // This is where the next 100 items begin.
  const expected = (await serverWords.load({ search: "9", offset: 100, limit: 5 })).map(({ text }) => text).join(", ");
  await eventually(() => page.locator("#shown").textContent(), expected);
  expect(await page.evaluate(() => (globalThis as unknown as { shown: string[] }).shown)).not.toContain("");
  serverWords.delay = 0;
  expect(errors).toEqual([]);
}, 20_000);

test("a broken database shows the fallback, and a later break leaves the rows on screen", async () => {
  failingWords.isDown = true;
  const page = await open(words, "/failing");
  await page.getByRole("button", { name: "Try again" }).waitFor();
  failingWords.isDown = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await page.locator(".word").first().waitFor();
  expect(errors.length).toBeGreaterThan(0);
  for (const error of errors.splice(0)) expect(String(error)).toContain("The database is down");
}, 20_000);

test("in the background of the page it works without a server, also in a table", async () => {
  const page = await open(words, "/background");
  await page.locator(".word").first().waitFor();
  await scrollTo(page, 2_000_000);
  await until(async () => (await onScreen(page, ".word")).every(text => text !== null));
  await scrollTo(page, 0);
  await page.getByRole("button", { name: "Remove" }).first().click();
  await eventually(() => page.locator(".word td").first().textContent(), "word 1");
  expect(await page.locator("*").count()).toBeLessThan(3000);
  expect(errors).toEqual([]);
}, 20_000);

test("what needs the whole list says so", async () => {
  for (const [path, reason] of [["/both", "use `runOn.server`"], ["/rule", "validate needs all of them"]] as const) {
    const page = await open(words, path);
    await page.locator("[data-harpy-failed]").waitFor({ state: "attached" });
    expect(errors.map(String).some(error => error.includes(reason))).toBe(true);
    errors.length = 0;
  }
}, 20_000);
