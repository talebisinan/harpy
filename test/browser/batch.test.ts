import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { startSlowNetwork } from "./slow-network.ts";
import { launchBrowser } from "./browser.ts";

const directory = new URL("./batch-app", import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

declare global {
  var seen: string[];
  var addFromPage: () => void;
}

async function start() {
  const errors: unknown[] = [];
  const server = await serveApp({ directory, port: 0, onError: error => errors.push(error) });
  const network = startSlowNetwork(server.port!);
  const page = await browser.newPage();
  page.on("pageerror", error => errors.push(error));
  await page.goto(network.url);
  await page.waitForFunction(() => [...document.querySelectorAll("output")].every(({ textContent }) => textContent === "0"));
  // The view with the buttons arrives by itself, and brings the first output.
  await page.locator(".batched").waitFor();
  // Observers run before the next frame, so every combination a person could see is in here.
  await page.evaluate(() => {
    globalThis.seen = [];
    const record = () => seen.push([...document.querySelectorAll("output")].map(({ textContent }) => textContent).join(" "));
    new MutationObserver(record).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  return {
    page, network, errors,
    async [Symbol.asyncDispose]() {
      await page.close();
      network[Symbol.dispose]();
      await server.stop(true);
    },
  };
}

const waitForAll = (page: Page, value: string) =>
  page.waitForFunction(value => [...document.querySelectorAll("output")].every(({ textContent }) => textContent === value), value);
const seenBy = (page: Page) => page.evaluate(() => seen);

test("one click changes five views in the page, the background and the server in one frame", async () => {
  await using app = await start();
  app.network.setRoundTrip(100);
  await app.page.locator(".batched").click();
  await waitForAll(app.page, "1");
  expect(await seenBy(app.page)).toEqual(["1 1 1 1 1"]);
  expect(app.errors).toEqual([]);
}, 15_000);

test("without batch, each view changes as soon as it can", async () => {
  await using app = await start();
  app.network.setRoundTrip(100);
  await app.page.locator(".apart").click();
  await waitForAll(app.page, "1");
  expect((await seenBy(app.page)).length).toBeGreaterThan(1);
}, 15_000);

test("fast clicks never show a mix", async () => {
  await using app = await start();
  app.network.setRoundTrip(40);
  await app.page.evaluate(async () => {
    for (let click = 0; click < 20; click++) {
      document.querySelector<HTMLButtonElement>(".batched")!.click();
      await new Promise(resolve => setTimeout(resolve, (click * 7) % 30));
    }
  });
  await waitForAll(app.page, "20");
  for (const values of await seenBy(app.page)) expect(new Set(values.split(" ")).size).toBe(1);
  expect(app.errors).toEqual([]);
}, 15_000);

test("page code can do it too", async () => {
  await using app = await start();
  app.network.setRoundTrip(60);
  await app.page.evaluate(() => addFromPage());
  await app.page.waitForFunction(() => seen.length > 0);
  expect(await seenBy(app.page)).toEqual(["0 1 1 1 1"]);
}, 15_000);

test("a lost server holds the rest back for half a second at most", async () => {
  await using app = await start();
  app.network.goDown();
  await app.page.locator("#server[data-harpy-offline]").waitFor({ state: "attached" });
  const waited = await app.page.evaluate(async () => {
    const started = performance.now();
    document.querySelector<HTMLButtonElement>(".batched")!.click();
    while (seen.length === 0) await new Promise(resolve => setTimeout(resolve, 5));
    return performance.now() - started;
  });
  expect(waited).toBeGreaterThan(400);
  expect(waited).toBeLessThan(900);
  expect(await seenBy(app.page)).toEqual(["1 1 1 0 0"]);
  app.network.comeBack();
  await waitForAll(app.page, "1");
  expect(app.errors).toEqual([]);
}, 15_000);
