import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { launchBrowser } from "./browser.ts";

const directory = new URL("./error-boundary-app", import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

async function start() {
  const reported = { server: [] as string[], page: [] as string[], console: [] as string[] };
  const server = await serveApp({ directory, port: 0, onError: error => reported.server.push(String(error)) });
  const page = await browser.newPage();
  page.on("pageerror", error => reported.page.push(error.message));
  page.on("console", message => { if (message.type() === "error") reported.console.push(message.text()); });
  await page.goto(server.url.href);
  return {
    page, reported, url: server.url.href,
    async [Symbol.asyncDispose]() {
      await page.close();
      await server.stop(true);
    },
  };
}

/** What each part of the view shows, by its name. */
const partsIn = (page: Page, place: string) =>
  page.evaluate(place => {
    const parts = document.querySelectorAll(`#${place} section`);
    return Object.fromEntries(Array.from(parts, part => [part.className, part.textContent]));
  }, place);

async function shows(page: Page, place: string, expected: Record<string, string>) {
  const deadline = Date.now() + 5000;
  while (!Bun.deepEquals(await partsIn(page, place), expected) && Date.now() < deadline) await Bun.sleep(10);
  expect(await partsIn(page, place)).toEqual(expected);
}

const FINE = {
  text: "before, ADA, after",
  attribute: "attribute",
  effect: "effect",
  component: "beforewaiting",
  list: "Ada of 2Bob of 2",
  virtual: "one of 2 for ADAtwo of 2 for ADA",
  object: "beforewaiting",
  nested: "outerADA",
  inner: "outerADA",
};
const FAILED = "TypeErrorRetry";
const LOST = {
  ...FINE,
  text: FAILED, attribute: FAILED, effect: FAILED, list: FAILED, virtual: FAILED,
  nested: "outer fallback",
  inner: "outerinner fallback",
};
const ALL_LOST = { ...LOST, component: FAILED, object: FAILED };

const PLACES = ["background", "page", "server", "both", "plain"] as const;

for (const place of PLACES) {
  test(`a part that fails shows its fallback and can be tried again (${place})`, async () => {
    await using app = await start();
    const { page, reported } = app;
    const click = (selector: string) => page.locator(`#${place} ${selector}`).click();
    // Views that arrive later would move this one while it is clicked.
    for (const each of PLACES) await shows(page, each, FINE);
    // So does the browser, once it has laid out the list that comes on screen.
    await page.locator(`#${place} .inner`).scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);

    // These fail when a value changes.
    await click(".lose");
    await shows(page, place, LOST);
    // The rest of the screen goes on. Two more fail while they are created, and what they had shown by then goes too.
    await click(".count");
    await page.waitForFunction(place => document.querySelector(`#${place} .count`)!.textContent === "1", place);
    await shows(page, place, ALL_LOST);

    // Still broken.
    for (const part of ["list", "virtual", "component"]) await click(`.${part} button`);
    await shows(page, place, ALL_LOST);

    await click(".restore");
    for (const part of ["text", "attribute", "effect", "component", "list", "virtual"]) await click(`.${part} button`);
    await shows(page, place, { ...FINE, component: "beforeADA", object: FAILED, nested: LOST.nested, inner: LOST.inner });
    // What came back is live again. The component read its value only once.
    await click(".lose");
    await shows(page, place, { ...ALL_LOST, component: "beforeADA" });

    const where = { background: "console", page: "page", server: "server", both: "console", plain: "page" } as const;
    const errors = reported[where[place]];
    expect(errors.some(error => /null|undefined/.test(error))).toBe(true);
    expect(errors.some(error => error.includes("The fallback failed too"))).toBe(true);
  }, 20_000);
}

test("a page drawn on the server arrives with the fallback", async () => {
  await using app = await start();
  await app.page.locator("#server .lose").click();
  await shows(app.page, "server", LOST);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const drawn = await context.newPage();
  await drawn.goto(app.url);
  expect(await drawn.locator("#server .text").textContent()).toBe(FAILED);
  expect(await drawn.locator("#server .count").textContent()).toBe("0");
  await context.close();
}, 20_000);
