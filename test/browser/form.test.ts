import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser } from "playwright-core";
import { launchBrowser } from "./browser.ts";

const directory = new URL("./form-app", import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

for (const place of ["page", "background", "server"]) {
  test(`a form in the ${place} is sent as one message, with errors for its fields`, async () => {
    const errors: unknown[] = [];
    const server = await serveApp({ directory, port: 0, onError: error => errors.push(error) });
    const page = await browser.newPage();
    page.on("pageerror", error => errors.push(error));
    await page.goto(`${server.url}#${place}`);
    const shown = async (text: string) => {
      await page.waitForFunction(text => document.querySelector(".errors")?.textContent === text, text);
    };

    // The browser's own check comes first.
    await page.click("text=Paid");
    expect(await page.locator(".status").textContent()).toBe("");
    await page.fill("[name=email]", `${place}.example`);
    await page.click("text=Paid");
    // A single value is no list, which the schema asks for.
    await shown(JSON.stringify({ email: "This is not an address", age: "You have to be 18", topics: "Invalid input: expected array, received string" }));

    await page.fill("[name=email]", `${place}@example`);
    await page.fill("[name=age]", "30");
    await page.check("[type=checkbox]");
    await page.click("text=Paid");
    await page.locator(".account").waitFor();
    expect(JSON.parse((await page.locator(".account").textContent())!)).toEqual({
      email: `${place}@example`, age: 30, topics: ["on", "news"], plan: "paid",
    });
    await shown("{}");

    await page.press("[name=email]", "Enter");
    await shown(JSON.stringify({ email: "Taken" }));
    expect(new URL(page.url()).search).toBe("");
    expect(errors).toEqual([]);
    await page.close();
    await server.stop(true);
  }, 20_000);
}
