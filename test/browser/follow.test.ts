import { serveApp, type ServeOptions } from "@harpy/bun";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { isPhone, launchBrowser } from "./browser.ts";

const directory = new URL("./follow-app", import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

async function start(options: Partial<ServeOptions> = {}) {
  /** Everything that the server, the page or its console reported. */
  const reported: string[] = [];
  const server = await serveApp({
    directory, port: 0, authenticate: () => ({ id: "ada" }), onError: error => reported.push(String(error)), ...options,
  });
  const context = await browser.newContext();
  return {
    server, context, reported,
    /**
     * `processors` decides how many threads the background features are spread over: four with 8, one with 2.
     * `delay` is how long each message to and from the server takes.
     */
    async open(path: string, { processors = 8, delay = 0 } = {}): Promise<Page> {
      const page = await context.newPage();
      if (delay > 0) {
        await page.routeWebSocket("**/harpy/connect", socket => {
          const target = socket.connectToServer();
          socket.onMessage(message => void setTimeout(() => target.send(message), delay));
          target.onMessage(message => void setTimeout(() => socket.send(message), delay));
        });
      }
      page.setDefaultTimeout(5_000);
      page.on("pageerror", error => reported.push(error.message));
      page.on("console", message => { if (message.type() === "error") reported.push(message.text()); });
      await page.addInitScript(listenToWorkers, processors);
      await page.goto(new URL(path, server.url).href);
      return page;
    },
    async [Symbol.asyncDispose]() {
      await context.close();
      await server.stop(true);
    },
  };
}

/** Notes what the page and its workers tell each other about followed states, such as "to state books". */
function listenToWorkers(processors: number): void {
  Object.defineProperty(navigator, "hardwareConcurrency", { get: () => processors });
  const told: string[] = ((globalThis as { told?: string[] }).told = []);
  const note = (direction: string, message: { kind?: string; feature?: string } | null) => {
    if (message?.kind?.toLowerCase().includes("state")) told.push(`${direction} ${message.kind} ${message.feature}`);
  };
  globalThis.Worker = class extends Worker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      this.addEventListener("message", ({ data }) => note("from", data));
    }

    override postMessage(message: never, ...rest: never[]): void {
      note("to", message);
      super.postMessage(message, ...rest);
    }
  };
}

const told = (page: Page, what: string) => page.evaluate(what => (globalThis as { told?: string[] }).told!.filter(each => each === what).length, what);
const shows = (page: Page, element: string, text: string) => page.locator(element).getByText(text, { exact: true }).waitFor();
const heading = (page: Page, text: string) => page.getByRole("heading", { name: text, exact: true }).waitFor();
const go = (page: Page, name: string) => page.getByRole("link", { name, exact: true }).click();
const press = (page: Page, name: string) => page.getByRole("button", { name }).click();

for (const processors of [8, 2]) {
  test(`views show the state of features in every other place, and each change of it (${processors} processors)`, async () => {
    await using app = await start();
    const page = await app.open("/", { processors });
    for (const element of ["#menu", "#footer"]) await shows(page, element, "Menu: 1 books, 0 done");
    await shows(page, "#chart", "Chart: 1 books, pointer at 0");
    await shows(page, "#status", "Status: pointer at 0, late 0");
    await shows(page, "#count", "Quiet is quiet Shout");
    // Both views of the menu share what one of them asked for.
    expect(await told(page, "from followState books")).toBe(1);
    const copies = await told(page, "from state books");

    await press(page, "Add");
    await press(page, "Finish");
    for (const element of ["#menu", "#footer"]) await shows(page, element, "Menu: 2 books, 1 done");
    await shows(page, "#chart", "Chart: 2 books, pointer at 0");
    expect(await told(page, "from state books")).toBe(copies + 2);
    // The menu needs a copy only if it runs in another thread than the books.
    expect(await told(page, "to state books")).toBe(processors === 8 ? copies + 2 : 0);

    await press(page, "Move from 0");
    await shows(page, "#chart", "Chart: 2 books, pointer at 1");
    await shows(page, "#status", "Status: pointer at 1, late 0");
    await go(page, "Late");
    await press(page, "Tick 0");
    await shows(page, "#status", "Status: pointer at 1, late 1");

    // A feature that nothing else uses starts next to the view that follows it, where its state needs no copy.
    await press(page, "Shout");
    await shows(page, "#count", "Quiet is loud Shout");
    expect(await told(page, "from state quiet")).toBe(0);
    expect(app.reported).toEqual([]);
  }, 30_000);
}

test("a view that comes back follows again, and one that is gone does not", async () => {
  await using app = await start();
  // Here the page of one book gets a thread of its own, and so a copy of its own.
  const page = await app.open("/books/a");
  /** Waits until this many threads follow the books. */
  const following = (threads: number) => page.waitForFunction(threads => {
    const count = (what: string) => (globalThis as { told?: string[] }).told!.filter(each => each === what).length;
    return count("from followState books") - count("from unfollowState books") === threads;
  }, threads);
  await heading(page, "Book a is running");
  expect(await page.title()).toBe("a of 1");
  await following(2);
  await press(page, "Finish");
  await heading(page, "Book a is done");

  for (let visit = 0; visit < 5; visit++) {
    await go(page, "Home");
    await heading(page, "Home");
    expect(await page.title()).toBe("Following");
    await press(page, "Add");
    await go(page, "One");
    await heading(page, "Book a is done");
    await page.waitForFunction(() => document.title === "a of " + document.querySelector("#books")!.textContent!.match(/\d+/)![0]);
  }
  expect(await page.title()).toBe("a of 6");
  await following(2);

  await go(page, "Home");
  await heading(page, "Home");
  await following(1);
  const copies = await told(page, "to state books");
  await press(page, "Add");
  await shows(page, "#menu", "Menu: 7 books, 1 done");
  // Only the menu is left to tell.
  expect(await told(page, "to state books")).toBe(copies + 1);
  expect(app.reported).toEqual([]);
}, 30_000);

test("features on the server follow each other, also in the page that the server draws", async () => {
  await using app = await start();
  const drawn = async (path: string) => (await fetch(new URL(path, app.server.url))).text();
  const guard = await drawn("/guard");
  expect(guard).toContain("Guard sees gold");
  expect(guard).toContain("<title data-harpy-title=\"Following\">Guarding gold</title>");
  expect(await drawn("/summary")).toContain("Board has 1");
  expect(await drawn("/orders")).toContain("111 of 250 orders");

  const page = await app.open("/guard");
  await press(page, "Swap");
  await heading(page, "Guard sees silver Swap");
  expect(await page.title()).toBe("Guarding silver");
  await go(page, "Orders");
  await heading(page, "111 of 250 orders");

  // A feature that runs in both places is followed in the browser, where its state is anyway.
  await go(page, "Summary");
  await heading(page, "Board has 1 Note");
  await press(page, "Note");
  await heading(page, "Board has 2 Note");
  await go(page, "Tally");
  await heading(page, "Tally of 2");
  expect(app.reported).toEqual([]);
}, 30_000);

test.skipIf(isPhone)("pointing at a link loads what its page follows", async () => {
  await using app = await start();
  const page = await app.open("/", { delay: 300 });
  await heading(page, "Home");
  await page.getByRole("link", { name: "Summary" }).hover();
  await page.waitForTimeout(1_500);
  const milliseconds = await page.evaluate(() => new Promise<number>(resolve => {
    const start = performance.now();
    new MutationObserver(() => {
      if (document.querySelector("h1")?.textContent?.startsWith("Board has 1")) resolve(performance.now() - start);
    }).observe(document.querySelector("#main")!, { childList: true, subtree: true });
    document.querySelector<HTMLElement>("[href='/summary']")!.click();
  }));
  // A round trip takes 600.
  expect(milliseconds).toBeLessThan(300);
  expect(app.reported).toEqual([]);
}, 30_000);

test("a view stays empty if the person may not use what it follows", async () => {
  await using app = await start();
  const page = await app.open("/");
  for (const name of ["Peek", "Peek board"]) {
    await go(page, name);
    await page.locator("#main[data-harpy-forbidden]").waitFor({ state: "attached" });
    expect(await page.locator("#main").textContent()).toBe("");
    await go(page, "Home");
    await heading(page, "Home");
    expect(await page.locator("#main[data-harpy-forbidden]").count()).toBe(0);
  }
  expect(await (await fetch(new URL("/peek", app.server.url))).text()).not.toContain("secret");
  expect(app.reported).toEqual([]);
}, 30_000);

const UNREACHABLE = [
  ["Wrong", '"wrong" cannot follow "vault", which runs on the server only'],
  ["Stranded", '"stranded" cannot follow "books", which runs in the browser only'],
  ["Lines", '"line-count" cannot follow "lines", which loads its items page by page'],
  ["Tool", '"uses-tool" cannot follow "tool", whose state is not plain data'],
  ["Lost", '"seeker" cannot follow "lost", which runs on the page, but the page does not know it'],
] as const;

test("a view that follows what it cannot reach makes room and says why", async () => {
  await using app = await start();
  const page = await app.open("/");
  for (const [name, reason] of UNREACHABLE) {
    await go(page, name);
    await page.locator("#main[data-harpy-failed]").waitFor({ state: "attached" });
    expect(await page.locator("#main").textContent()).toBe("");
    expect(app.reported.filter(text => text.includes(reason))).not.toEqual([]);
    await go(page, "Home");
    await heading(page, "Home");
  }
  // The rest of the page goes on.
  await press(page, "Add");
  await shows(page, "#menu", "Menu: 2 books, 0 done");
}, 30_000);

test("a following view shows its last screen while it starts, and its messages can be looked at", async () => {
  await using app = await start({ debug: true });
  const page = await app.open("/");
  await press(page, "Add");
  await shows(page, "#footer", "Menu: 2 books, 0 done");
  await page.getByRole("button", { name: "Messages", exact: true }).click();
  await page.getByRole("region", { name: "Messages" }).locator("ol > li", { hasText: "add" }).first().waitFor();

  const loading = Promise.withResolvers<void>();
  await app.context.route("**/harpy/worker.js*", async route => (await loading.promise, route.continue()));
  await page.reload();
  await page.locator("#footer[data-harpy-last-screen]").waitFor();
  expect(await page.locator("#footer").textContent()).toBe("Menu: 2 books, 0 done");
  expect(await page.locator("#menu").textContent()).toBe("");
  loading.resolve();
  // A background feature starts over when the page loads again.
  await shows(page, "#footer:not([data-harpy-last-screen])", "Menu: 1 books, 0 done");
  expect(app.reported).toEqual([]);
}, 30_000);
