import { serveApp, type ServeOptions } from "@harpy/bun";
import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { stock } from "./last-screen-app/stock.ts";
import { launchBrowser } from "./browser.ts";

const directory = new URL("./last-screen-app", import.meta.url).pathname;
const LAST = "#app[data-harpy-last-screen]";
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());
const fullStock = stock();
afterEach(() => stock.set(fullStock));

/** A visitor who comes back. `hold` keeps the features from loading until it is called again. */
async function start(options: Partial<ServeOptions> = {}) {
  const errors: unknown[] = [];
  const server = await serveApp({ directory, port: 0, timeouts: { idle: 0 }, onError: error => errors.push(error), ...options });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error));
  let holding = Promise.withResolvers<void>();
  holding.resolve();
  await context.route("**/harpy/worker.js*", async route => (await holding.promise, route.continue()));
  await page.routeWebSocket("**/harpy/connect", async socket => {
    const early: (string | Buffer)[] = [];
    let send = (message: string | Buffer): void => void early.push(message);
    socket.onMessage(message => send(message));
    await holding.promise;
    const target = socket.connectToServer();
    send = message => target.send(message);
    early.forEach(send);
  });
  return {
    page, errors,
    visit: (name: string) => page.goto(`${server.url}?${name}`),
    hold: () => { holding = Promise.withResolvers(); },
    release: () => holding.resolve(),
    async [Symbol.asyncDispose]() {
      holding.resolve();
      await context.close();
      await server.stop(true);
    },
  };
}

const names = (page: Page) => page.locator("b").allTextContents();
const isLive = (page: Page) => page.waitForFunction(() => {
  const app = document.querySelector("#app")!;
  return !app.hasAttribute("data-harpy-last-screen") && app.childNodes.length > 0;
});

for (const place of ["background", "server"]) {
  test(`the last screen of a ${place} feature is there before the feature, and early actions count`, async () => {
    await using app = await start();
    const { page } = app;
    await app.visit(place);
    await isLive(page);
    const before = await names(page);
    app.hold();
    await app.visit(place);
    await page.locator(LAST).waitFor();
    expect(await names(page)).toEqual(before);
    expect(await page.locator("li input").evaluateAll(all => all.map(box => (box as HTMLInputElement).checked))).toEqual([false, true, false, false, false]);

    await page.locator("ul").evaluate(list => list.scrollTo(0, 20));
    await page.locator("li").nth(2).locator("button").click();
    await page.locator(".pick").click();
    await page.locator(".draft").fill("hello");
    await page.locator(".draft").evaluate((field: HTMLInputElement) => field.setSelectionRange(1, 3));
    expect(await names(page)).toEqual(before);
    // The clicks can have scrolled the list a little further.
    const scrolledTo = await page.locator("ul").evaluate(list => list.scrollTop);
    expect(scrolledTo).toBeGreaterThanOrEqual(20);
    app.release();
    await isLive(page);

    await page.waitForFunction(() => document.querySelectorAll("li").length === 4);
    expect(await names(page)).toEqual(before.toSpliced(2, 1));
    await page.waitForFunction(() => document.querySelector(".heard")!.textContent === "hello" && document.querySelector(".picked")!.textContent === "true");
    expect(await page.evaluate(() => {
      const { className, value, selectionStart, selectionEnd } = document.activeElement as HTMLInputElement;
      return [className, value, selectionStart, selectionEnd, document.querySelector("ul")!.scrollTop];
    })).toEqual(["draft", "hello", 1, 3, scrolledTo]);
    expect(app.errors).toEqual([]);
  }, 20_000);
}

test("a click on a row does nothing when the rows have changed since", async () => {
  await using app = await start();
  const { page } = app;
  const items = stock();
  await app.visit("server");
  await isLive(page);
  app.hold();
  await app.visit("server");
  await page.locator(LAST).waitFor();
  await page.locator("li").nth(0).locator("button").click();
  // The first row is another one now.
  stock.set(items.slice(1));
  try {
    app.release();
    await isLive(page);
    await page.waitForTimeout(200);
    expect(await names(page)).toEqual(items.slice(1).map(({ name }) => name));
    expect(app.errors).toEqual([]);
  } finally {
    stock.set(items);
  }
}, 20_000);

test("the last screen goes when the feature has nothing to show any more", async () => {
  await using app = await start();
  const { page } = app;
  const items = stock();
  await app.visit("empty");
  await isLive(page);
  app.hold();
  await app.visit("empty");
  await page.locator(LAST).waitFor();
  stock.set([]);
  try {
    app.release();
    await page.waitForFunction(() => document.querySelector("#app")!.childNodes.length === 0);
    expect(await page.locator(LAST).count()).toBe(0);
  } finally {
    stock.set(items);
  }
}, 20_000);

test("a server screen is not kept while somebody is signed in, nor shown to somebody without the right", async () => {
  let user: { id: string } | null = null;
  await using app = await start({ authenticate: () => user });
  const { page } = app;
  const stored = () => page.evaluate(() => Object.keys(localStorage));
  await app.visit("server");
  await isLive(page);
  await page.goto("about:blank");
  user = { id: "ada" };
  await app.visit("server");
  expect(await stored()).toHaveLength(1);
  await isLive(page);
  await app.visit("background");
  await isLive(page);
  expect(await stored()).toHaveLength(0);
}, 20_000);
