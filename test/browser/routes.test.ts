import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { launchBrowser } from "./browser.ts";

const directory = new URL("../../examples/routes", import.meta.url).pathname;
const errors: unknown[] = [];
let browser: Browser;
let server: Awaited<ReturnType<typeof serveApp>>;

beforeAll(async () => {
  [browser, server] = await Promise.all([
    launchBrowser(),
    serveApp({
      directory, port: 0, onError: error => errors.push(error),
      routes: { "/old": () => new Response("From before") },
    }),
  ]);
});
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
});

async function open(path: string): Promise<Page> {
  const page = await browser.newPage();
  page.setDefaultTimeout(10_000);
  page.on("pageerror", error => errors.push(error));
  await page.goto(new URL(path, server.url).href);
  await isAlive(page);
  return page;
}

/** Until then, the page shows what the server has drawn. */
const isAlive = (page: Page) => page.waitForFunction(() => document.querySelector("[data-harpy-first-screen]") === null);

/** Marks the document, so that a test can see whether another one was loaded. */
const mark = (page: Page) => page.evaluate(() => void ((globalThis as { isSame?: boolean }).isSame = true));
const isSame = (page: Page) => page.evaluate(() => (globalThis as { isSame?: boolean }).isSame === true);

const heading = (page: Page, text: string) => page.getByRole("heading", { name: text, exact: true }).waitFor();
const link = (page: Page, name: string) => page.getByRole("link", { name, exact: true });

test("links and the back button change the screen without loading the page again", async () => {
  const page = await open("/");
  await heading(page, "Home");
  await page.getByRole("button").click();
  await page.getByText("Waved 1 times").waitFor();
  await mark(page);

  await link(page, "Books").click();
  await heading(page, "All books");
  expect(new URL(page.url()).pathname).toBe("/books");
  expect(await page.title()).toBe("All books");
  expect(await page.locator("[aria-current=page]").allTextContents()).toEqual(["Books"]);

  await link(page, "Book 2").click();
  await heading(page, "Book 2");
  expect(await page.title()).toBe("Book 2");
  const element = await page.locator("h1").elementHandle();
  await link(page, "Next").click();
  await heading(page, "Book 3");
  expect(await page.title()).toBe("Book 3");
  // Only the values changed.
  expect(await element!.evaluate(node => node.isConnected)).toBe(true);

  await page.goBack();
  await heading(page, "Book 2");
  await page.goBack();
  await page.goBack();
  await heading(page, "Home");
  await page.getByText("Waved 1 times").waitFor();
  expect(await page.title()).toBe("Books");
  await page.goForward();
  await heading(page, "All books");
  expect(await page.locator("main h1").count()).toBe(1);
  expect(await isSame(page)).toBe(true);
}, 30_000);

test("a new screen starts at the top, and going back returns to where one was", async () => {
  const page = await open("/books");
  await heading(page, "All books");
  await link(page, "Book 50").scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  expect(before).toBeGreaterThan(300);
  await link(page, "Book 50").click();
  await heading(page, "Book 50");
  await page.waitForFunction(() => scrollY === 0);
  await page.goBack();
  await heading(page, "All books");
  await page.waitForFunction(y => Math.abs(scrollY - y) < 2, before);
}, 30_000);

test("the address can hold what somebody searches for", async () => {
  const page = await open("/search?name=12");
  await page.getByText("1 found").waitFor();
  await mark(page);
  const field = page.getByRole("searchbox");
  expect(await field.inputValue()).toBe("12");
  await field.fill("");
  await page.getByText("60 found").waitFor();
  await field.pressSequentially("ook 3");
  await page.getByText("11 found").waitFor();
  expect(new URL(page.url()).searchParams.get("name")).toBe("ook 3");
  expect(await field.evaluate(node => node === document.activeElement)).toBe(true);
  await link(page, "Book 33").click();
  await heading(page, "Book 33");
  await page.goBack();
  await page.getByText("11 found").waitFor();
  expect(await page.getByRole("searchbox").inputValue()).toBe("ook 3");
  expect(await isSame(page)).toBe(true);
}, 30_000);

test("the server sends each page with its title and content", async () => {
  const get = async (path: string) => {
    const response = await fetch(new URL(path, server.url));
    return { status: response.status, html: await response.text() };
  };
  const one = await get("/books/7");
  expect(one.status).toBe(200);
  expect(one.html).toContain(">Book 7</title>");
  expect(one.html).toContain("<h1>Book 7</h1>");
  expect(one.html).not.toContain("All books");
  expect((await get("/books")).html).toContain('aria-current="page">Books</a>');
  expect((await get("/nowhere/at/all")).status).toBe(404);
  expect((await get("/books/%E0%A4%A")).status).toBe(404);
  expect(await get("/old")).toEqual({ status: 200, html: "From before" });
});

test("addresses that no screen has go to the server", async () => {
  const page = await open("/nowhere");
  await heading(page, "There is nothing at /nowhere");
  expect(await page.title()).toBe("Not found");
  await mark(page);
  await page.evaluate(() => {
    const link = Object.assign(document.createElement("a"), { href: "/old", textContent: "Old" });
    document.body.append(link);
  });
  await link(page, "Old").click();
  await page.getByText("From before").waitFor();
  expect(await isSame(page)).toBe(false);
}, 30_000);

test("without the Navigation API, every link loads its page", async () => {
  const context = await browser.newContext();
  await context.addInitScript(() => Object.defineProperty(globalThis, "navigation", { value: undefined }));
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error));
  await page.goto(new URL("/books", server.url).href);
  await heading(page, "All books");
  await link(page, "Book 2").click();
  await heading(page, "Book 2");
  await page.goBack();
  await heading(page, "All books");
  await link(page, "Search").click();
  await page.getByRole("searchbox").fill("44");
  await page.getByText("1 found").waitFor();
  await page.waitForURL("**/search?name=44");
  await context.close();
}, 30_000);

test("an agent in the browser can open every page", async () => {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    const tools = new Map<string, { description: string; execute(input: unknown): Promise<string> }>();
    const modelContext = {
      async registerTool(tool: { name: string } & (typeof tools extends Map<string, infer T> ? T : never), { signal }: { signal: AbortSignal }) {
        tools.set(tool.name, tool);
        signal.addEventListener("abort", () => { if (tools.get(tool.name) === tool) tools.delete(tool.name); });
      },
    };
    Object.defineProperty(Document.prototype, "modelContext", { value: modelContext });
    Object.assign(globalThis, { tools });
  });
  const page = await context.newPage();
  await page.goto(server.url.href);
  await heading(page, "Home");
  type Tools = Map<string, { description: string; execute(input: unknown): Promise<string> }>;
  const call = (path: string) => page.evaluate(path => (globalThis as unknown as { tools: Tools }).tools.get("navigate")!.execute({ path }), path);
  const names = () => page.evaluate(() => [...(globalThis as unknown as { tools: Tools }).tools.keys()].sort());
  await page.waitForFunction(() => (globalThis as unknown as { tools: Tools }).tools.has("home_wave"));
  const description = await page.evaluate(() => (globalThis as unknown as { tools: Tools }).tools.get("navigate")!.description);
  expect(description).toContain("/books/:id (One book and its notes)");
  expect(description).not.toContain("/*");
  expect(JSON.parse(await call("/books/4"))).toEqual({ status: "done", path: "/books/4" });
  // The page is there by the time the agent hears back.
  expect(await page.locator("h1").textContent()).toBe("Book 4");
  expect(await names()).toEqual(["navigate"]);
  for (const wrong of ["/nowhere", "https://example.com/books", "javascript:alert(1)"]) {
    expect(JSON.parse(await call(wrong)).status).toBe("refused");
  }
  await context.close();
}, 30_000);

test("nothing went wrong on the way", () => {
  expect(errors).toEqual([]);
});
