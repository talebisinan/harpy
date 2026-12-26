import { serveApp, type ServeOptions } from "@harpy/bun";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, Locator, Page } from "playwright-core";
import { startSlowNetwork } from "./slow-network.ts";
import { launchBrowser } from "./browser.ts";

const directory = new URL("../../examples/places", import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

async function start(options: Partial<ServeOptions> = {}) {
  const serverErrors: unknown[] = [];
  const server = await serveApp({ directory, port: 0, onError: error => serverErrors.push(error), ...options });
  const network = startSlowNetwork(server.port!);
  const context = await browser.newContext();
  const openPage = async () => {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(network.url);
    await page.locator("#tasks ul").waitFor({ state: "attached" });
    return { page, errors };
  };
  return {
    network, serverErrors, openPage, server,
    async [Symbol.asyncDispose]() {
      await context.close();
      network[Symbol.dispose]();
      await server.stop(true);
    },
  };
}

async function eventually(read: () => Promise<unknown>, expected: unknown) {
  const deadline = Date.now() + 4000;
  let actual = await read();
  while (!Bun.deepEquals(actual, expected) && Date.now() < deadline) {
    await Bun.sleep(10);
    actual = await read();
  }
  expect(actual).toEqual(expected);
}

const names = (list: Locator) => () => list.locator(".name").allTextContents();
const markRows = (list: Locator) =>
  list.locator("li").evaluateAll(rows => rows.forEach(row => Object.assign(row, { original: true })));
const originalRows = (list: Locator) =>
  list.locator("li").evaluateAll(rows => rows.filter(row => "original" in row).length);

describe("the same shopping list works in every place", () => {
  for (const place of ["page", "background", "server"]) {
    test(place, async () => {
      await using app = await start();
      const { page, errors } = await app.openPage();
      const list = page.locator(`#${place}`);
      await eventually(names(list), ["Apples", "Bread", "Cheese"]);
      await markRows(list);

      await list.locator("input").fill("Dates");
      await list.locator("input").press("Enter");
      await eventually(names(list), ["Apples", "Bread", "Cheese", "Dates"]);
      expect(await list.locator("input").inputValue()).toBe("");

      await list.locator(".reverse").click();
      await list.locator('li[data-id="2"] .more').click();
      await list.locator('li[data-id="1"] .remove').click();
      await eventually(names(list), ["Dates", "Cheese", "Bread"]);
      await eventually(() => list.locator(".total").textContent(), "4");
      expect(await originalRows(list)).toBe(2);
      expect(errors).toEqual([]);
      expect(app.serverErrors).toEqual([]);
    }, 15_000);
  }
});

test("each place gets only its own code", async () => {
  await using app = await start();
  const load = async (path: string) => (await fetch(new URL(path, app.server.url))).text();
  const [page, worker] = await Promise.all([load("/harpy/page.js"), load("/harpy/worker.js")]);
  for (const code of [page, worker]) expect(code).not.toContain("CREATE TABLE");
  expect(page).not.toContain("New task");
  expect(worker).toContain("New task");
});

test("fast typing survives a slow network", async () => {
  await using app = await start();
  const { page } = await app.openPage();
  const input = page.locator("#server input");
  await input.waitFor();
  app.network.setRoundTrip(300);
  await input.pressSequentially("Dragon fruit", { delay: 40 });
  expect(await input.inputValue()).toBe("Dragon fruit");
  await eventually(() => page.locator("#server[data-harpy-waiting]").count(), 0);
  expect(await input.inputValue()).toBe("Dragon fruit");
  await input.press("Enter");
  await eventually(() => page.locator("#server[data-harpy-waiting]").count(), 1);
  await eventually(names(page.locator("#server")), ["Apples", "Bread", "Cheese", "Dragon fruit"]);
  await eventually(() => page.locator("#server[data-harpy-waiting]").count(), 0);
}, 15_000);

test("clicks made during a disconnect arrive afterwards, once", async () => {
  await using app = await start();
  const { page, errors } = await app.openPage();
  const list = page.locator("#server");
  await eventually(names(list), ["Apples", "Bread", "Cheese"]);
  await markRows(list);

  app.network.goDown();
  await eventually(() => page.locator("#server[data-harpy-offline]").count(), 1);
  for (let i = 0; i < 3; i++) await list.locator('li[data-id="1"] .more').click();
  await page.locator("#background .counter, #background .reverse").first().click();
  await eventually(names(page.locator("#background")), ["Cheese", "Bread", "Apples"]);
  app.network.comeBack();

  await eventually(() => list.locator(".total").textContent(), "6");
  await eventually(() => page.locator("#server[data-harpy-offline]").count(), 0);
  expect(await originalRows(list)).toBe(3);
  expect(errors).toEqual([]);
}, 15_000);

test("a page that was away too long starts again cleanly", async () => {
  await using app = await start({ timeouts: { disconnect: 50 } });
  const { page, errors } = await app.openPage();
  const list = page.locator("#server");
  await eventually(names(list), ["Apples", "Bread", "Cheese"]);
  await list.locator(".reverse").click();
  await eventually(names(list), ["Cheese", "Bread", "Apples"]);
  app.network.goDown();
  await Bun.sleep(200);
  app.network.comeBack();
  await eventually(names(list), ["Apples", "Bread", "Cheese"]);
  await list.locator(".reverse").click();
  await eventually(names(list), ["Cheese", "Bread", "Apples"]);
  expect(errors).toEqual([]);
}, 15_000);

test("pages share what is outside a feature and nothing else", async () => {
  await using app = await start();
  const [first, second] = [await app.openPage(), await app.openPage()];
  await first.page.locator("#server .reverse").click();
  await first.page.locator("#task-form input").fill("Write docs");
  await first.page.locator("#task-form input").press("Enter");
  const titles = (page: Page) => () => page.locator("#tasks .title").allTextContents();
  await eventually(titles(first.page), ["Write docs"]);
  await eventually(titles(second.page), ["Write docs"]);
  await eventually(names(first.page.locator("#server")), ["Cheese", "Bread", "Apples"]);
  expect(await names(second.page.locator("#server"))()).toEqual(["Apples", "Bread", "Cheese"]);
  await second.page.locator("#tasks button").click();
  await eventually(titles(first.page), []);
}, 15_000);

test("hostile connections are refused without harming others", async () => {
  await using app = await start();
  const { page } = await app.openPage();
  const connect = new URL("/harpy/connect", app.server.url);
  expect((await fetch(connect, { headers: { origin: "https://evil.example" } })).status).toBe(403);

  const attack = (...frames: string[]) =>
    new Promise<string[]>(resolve => {
      const replies: string[] = [];
      const socket = new WebSocket(connect.href.replace("http", "ws"), {
        headers: { origin: app.server.url.origin },
      } as unknown as string[]);
      socket.onopen = () => {
        socket.send('{"session":"guessed","received":0}');
        for (const frame of frames) socket.send(frame);
        setTimeout(() => socket.close(), 200);
      };
      socket.onmessage = ({ data }) => replies.push(String(data));
      socket.onclose = () => resolve(replies);
    });
  const deliver = (feature: string, name: string) =>
    JSON.stringify({ number: 1, message: { kind: "deliver", call: 1, feature, sender: { kind: "person" }, messages: [{ name, payload: {} }] } });

  expect((await attack("{}"))[0]).toContain('"fresh":true');
  for (const frame of [deliver("tasks", "constructor"), deliver("tasks", "addTask")]) {
    expect((await attack(frame)).at(-1)).toContain('"refused"');
  }
  for (const frame of [deliver("background-list", "x"), deliver("nobody", "x")]) {
    expect((await attack(frame)).at(-1)).toContain('"failed"');
  }
  await page.locator("#server .reverse").click();
  await eventually(names(page.locator("#server")), ["Cheese", "Bread", "Apples"]);
  expect(await page.locator("#tasks li").count()).toBe(0);
}, 15_000);

test("a sender learns the outcome across threads and the network", async () => {
  await using app = await start();
  const { page } = await app.openPage();
  const warnings: string[] = [];
  page.on("console", message => message.type() === "warning" && warnings.push(message.text()));
  await page.locator("#task-form input").fill("x".repeat(201));
  await page.locator("#task-form input").press("Enter");
  await eventually(() => page.locator("#task-form [role=alert]").allTextContents(), [
    "Not added: Too big: expected string to have <=200 characters",
  ]);
  expect(await page.locator("#task-form input").inputValue()).toHaveLength(201);
  expect(warnings).toHaveLength(1);
  await page.locator("#task-form input").fill("Short");
  await page.locator("#task-form input").press("Enter");
  await eventually(() => page.locator("#tasks .title").allTextContents(), ["Short"]);
  await eventually(() => page.locator("#task-form [role=alert]").count(), 0);
}, 15_000);
