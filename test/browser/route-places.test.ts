import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { isPhone, launchBrowser } from "./browser.ts";

const directory = new URL("./route-app", import.meta.url).pathname;
const errors: unknown[] = [];
let browser: Browser;
let server: Awaited<ReturnType<typeof serveApp>>;

beforeAll(async () => {
  [browser, server] = await Promise.all([
    launchBrowser(), serveApp({ directory, port: 0, authenticate: () => ({ id: "ada" }), onError: error => errors.push(error) }),
  ]);
});
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
});

/** `delay` is how long each message to and from the server takes. */
async function open(path: string, delay = 0): Promise<Page> {
  const page = await browser.newPage();
  page.setDefaultTimeout(5_000);
  page.on("pageerror", error => errors.push(error));
  if (delay > 0) {
    await page.routeWebSocket("**/harpy/connect", socket => {
      const target = socket.connectToServer();
      socket.onMessage(message => void setTimeout(() => target.send(message), delay));
      target.onMessage(message => void setTimeout(() => socket.send(message), delay));
    });
  }
  await page.goto(new URL(path, server.url).href);
  return page;
}

const heading = (page: Page, text: string) => page.getByRole("heading", { name: text, exact: true }).waitFor();
const go = (page: Page, name: string) => page.getByRole("link", { name, exact: true }).click();

test("the path that fits best wins, and a feature in its own element shows next to it", async () => {
  const page = await open("/");
  await heading(page, "Start");
  expect(await page.locator("#list").textContent()).toBe("");
  await go(page, "New");
  await heading(page, "New task");
  expect(await page.locator("#list").textContent()).toBe("Chosen: new");
  await go(page, "One");
  await heading(page, "Task a b");
  expect(await page.locator("#list").textContent()).toBe("Chosen: a b");
  await page.getByRole("button").click();
  await page.getByRole("button", { name: "1" }).waitFor();
  // Nothing in the main element belongs to this page, but the list does.
  await go(page, "Tasks");
  await page.waitForFunction(() => document.querySelector("#main")!.childNodes.length === 0);
  expect(await page.locator("#list").textContent()).toBe("Chosen: none");
  await go(page, "Start");
  await heading(page, "Start");
  expect(await page.locator("#list").textContent()).toBe("");
}, 30_000);

test("a slow screen leaves the one before it in place until it is there", async () => {
  const page = await open("/tasks/1");
  await heading(page, "Task 1");
  await page.evaluate(() => {
    const seen = ((globalThis as { seen?: string[] }).seen = [] as string[]);
    new MutationObserver(() => seen.push(document.querySelector("#main")!.textContent!)).observe(document.querySelector("#main")!, { childList: true, subtree: true });
  });
  await go(page, "Slow");
  await page.locator("#main[data-harpy-waiting] h1", { hasText: "Task 1" }).waitFor();
  await heading(page, "Slow");
  expect(await page.locator("#main[data-harpy-waiting]").count()).toBe(0);
  expect(await page.evaluate(() => (globalThis as { seen?: string[] }).seen)).toEqual(["Slow"]);
}, 30_000);

test("leaving again before a slow screen is there shows the right one", async () => {
  const page = await open("/tasks/1", 150);
  await heading(page, "Task 1");
  await go(page, "Find");
  await go(page, "New");
  await heading(page, "New task");
  await page.waitForTimeout(700);
  expect(await page.locator("#main").textContent()).toBe("New task");
  expect(await page.locator("#main[data-harpy-waiting]").count()).toBe(0);
}, 30_000);

test("typing into a field that is in the address loses nothing, however slow the server is", async () => {
  const page = await open("/find", 80);
  await heading(page, "Find");
  await page.locator("input").pressSequentially("somewhere", { delay: 35 });
  await page.getByText("Looking for somewhere").waitFor();
  expect(await page.locator("input").inputValue()).toBe("somewhere");
  expect(new URL(page.url()).search).toBe("?for=somewhere");
}, 30_000);

test("going back to a very long list returns to the same line", async () => {
  const page = await open("/long");
  await heading(page, "Long");
  const line = page.getByText("Line 4000", { exact: true });
  const position = () => line.evaluate(line => line.getBoundingClientRect().top);
  // Rows far away have an assumed height until they are near.
  for (let i = 0; i < 3; i++) {
    await line.evaluate(line => line.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(150);
  }
  const before = await position();
  expect(before).toBeGreaterThan(100);
  await line.click();
  await heading(page, "Task Line 4000");
  await page.goBack();
  await heading(page, "Long");
  await page.waitForTimeout(500);
  expect(Math.abs((await position()) - before)).toBeLessThan(3);
}, 30_000);

test("parts of the page that scroll by themselves do the same", async () => {
  const page = await open("/tasks/1");
  await heading(page, "Task 1");
  await page.evaluate(() => document.body.classList.add("parts"));
  const scroll = (top?: number) => page.evaluate(top => ["#main", "#list"].map(selector => {
    const part = document.querySelector(selector)!;
    if (top !== undefined) part.scrollTop = top;
    return part.scrollTop;
  }), top);
  expect(await scroll(90)).toEqual([90, 90]);
  await go(page, "One");
  await heading(page, "Task a b");
  await page.waitForFunction(() => document.querySelector("#main")!.scrollTop === 0);
  // The list is still the same.
  expect(await scroll()).toEqual([0, 90]);
  expect((await scroll(500))[0]).toBe(500);
  await go(page, "Long");
  await heading(page, "Long");
  expect((await scroll())[0]).toBe(0);
  await page.goBack();
  await heading(page, "Task a b");
  await page.waitForFunction(() => document.querySelector("#main")!.scrollTop === 500);
}, 30_000);

test.skipIf(isPhone)("pointing at a link loads what the server has for it", async () => {
  const page = await open("/", 300);
  await heading(page, "Start");
  await page.getByRole("link", { name: "Shared" }).hover();
  await page.waitForTimeout(1_200);
  const milliseconds = await page.evaluate(() => new Promise<number>(resolve => {
    const start = performance.now();
    new MutationObserver(() => {
      if (document.querySelector("h1")?.textContent === "Shared") resolve(performance.now() - start);
    }).observe(document.querySelector("#main")!, { childList: true, subtree: true });
    document.querySelector<HTMLElement>("[href='/shared']")!.click();
  }));
  // A round trip takes 600.
  expect(milliseconds).toBeLessThan(300);
}, 30_000);

test("features can navigate, also to a place in a page", async () => {
  const page = await open("/");
  await page.getByRole("button", { name: "Go" }).click();
  await page.getByText("Looking for x#end").waitFor();
  await page.goBack();
  await heading(page, "Start");
}, 30_000);

test("a screen that the person may not see stays empty", async () => {
  const page = await open("/");
  await heading(page, "Start");
  await go(page, "Secret");
  await page.locator("#main[data-harpy-forbidden]").waitFor({ state: "attached" });
  expect(await page.locator("#main").textContent()).toBe("");
  expect(await page.title()).toBe("Routes");
  await go(page, "Start");
  await heading(page, "Start");
  expect(await page.locator("#main[data-harpy-forbidden]").count()).toBe(0);
}, 30_000);

test("nothing went wrong on the way", () => {
  expect(errors).toEqual([]);
});
