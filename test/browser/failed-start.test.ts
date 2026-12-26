import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser } from "playwright-core";
import { launchBrowser } from "./browser.ts";

const directory = new URL("./failed-start-app", import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

for (const place of ["background", "page", "server", "both"]) {
  test(`a page that cannot start makes room, and works once its cause is gone (${place})`, async () => {
    let isReady = false;
    const reported: string[] = [];
    await using server = await serveApp({
      directory, port: 0, onError: error => reported.push(String(error)),
      routes: { "/items": () => (isReady ? Response.json([{ id: "a" }, { id: "b" }]) : new Response(null, { status: 503 })) },
    });
    globalThis.itemsOrigin = server.url.href;
    const page = await browser.newPage();
    page.on("pageerror", error => reported.push(error.message));
    page.on("console", message => reported.push(message.text()));
    const go = (name: string) => page.getByRole("link", { name, exact: true }).click();
    const heading = (text: string) => page.getByRole("heading", { name: text, exact: true }).waitFor();
    const main = page.locator("main");
    await page.goto(server.url.href);
    await heading("Home");

    for (const [name, cause] of [["crash", "Crashed on purpose"], ["items", "There is no database"]] as const) {
      await go(`${place} ${name}`);
      await page.locator("main[data-harpy-failed]").waitFor({ state: "attached" });
      expect(await main.innerHTML()).toBe("");
      expect(await main.getAttribute("data-harpy-waiting")).toBeNull();
      // The browser knows that it has arrived.
      await page.waitForFunction(() => navigation.transition === null);
      expect(reported.some(text => text.includes(cause))).toBe(true);
      await go("home");
      await heading("Home");
      expect(await main.getAttribute("data-harpy-failed")).toBeNull();
    }

    isReady = true;
    await go(`${place} items`);
    await heading("2 items");
    expect(await main.getAttribute("data-harpy-failed")).toBeNull();
    await page.close();
  }, 20_000);
}
