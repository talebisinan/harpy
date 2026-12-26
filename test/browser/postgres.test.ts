import { serveApp, type ServeOptions } from "@harpy/bun";
import { SQL } from "bun";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { launchBrowser } from "./browser.ts";

/** An empty PostgreSQL server to test with, such as `postgres://postgres@localhost:5432/postgres`. */
const { HARPY_TEST_DATABASE: admin } = process.env;
const testWithDatabase = test.skipIf(admin === undefined);
const at = (name: string) => new URL(`./${name}`, import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  if (admin !== undefined) browser = await launchBrowser();
});
afterAll(() => browser?.close());

/** A database of its own for a test, and as many servers as it wants. */
async function start(directory: string) {
  const name = `harpy_test_${crypto.randomUUID().replaceAll("-", "")}`;
  await using sql = new SQL(admin!);
  await sql.unsafe(`create database ${name}`);
  const url = new URL(admin!);
  url.pathname = name;
  const errors: unknown[] = [];
  return {
    url: url.href, errors,
    serve: (options: Partial<ServeOptions> = {}) =>
      serveApp({ directory, port: 0, database: url.href, onError: error => errors.push(error), ...options }),
    async open(server: { url: URL }): Promise<Page> {
      const page = await browser.newPage();
      page.on("pageerror", error => errors.push(error));
      await page.goto(server.url.href);
      return page;
    },
  };
}

const shows = (page: Page, value: string) =>
  page.waitForFunction(value => document.querySelector("#server")!.textContent === value, value);

testWithDatabase("two servers count together, and a restart loses nothing", async () => {
  const app = await start(at("batch-app"));
  const servers = await Promise.all([app.serve(), app.serve()]);
  const pages = await Promise.all(servers.map(app.open));
  await Promise.all(pages.map(page => Promise.all([shows(page, "0"), page.locator(".apart").waitFor()])));
  await Promise.all(pages.map(page => page.evaluate(() => {
    for (let i = 0; i < 25; i++) document.querySelector<HTMLButtonElement>(".apart")!.click();
  })));
  await Promise.all(pages.map(page => shows(page, "50")));
  await Promise.all(servers.map(server => server.stop(true)));

  const restarted = await app.serve();
  await shows(await app.open(restarted), "50");
  await restarted.stop(true);
  expect(app.errors).toEqual([]);
}, 30_000);

testWithDatabase("a batch still shows in one frame", async () => {
  const app = await start(at("batch-app"));
  await using server = await app.serve();
  const page = await app.open(server);
  await page.waitForFunction(() => [...document.querySelectorAll("output")].every(({ textContent }) => textContent === "0"));
  await page.locator(".batched").waitFor();
  await page.evaluate(() => {
    globalThis.seen = [];
    const record = () => seen.push([...document.querySelectorAll("output")].map(({ textContent }) => textContent).join(" "));
    new MutationObserver(record).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  for (let i = 0; i < 3; i++) {
    await page.click(".batched");
    await page.waitForFunction(count => seen.length === count, i + 1);
  }
  expect(await page.evaluate(() => seen)).toEqual(["1 1 1 1 1", "2 2 2 2 2", "3 3 3 3 3"]);
  expect(app.errors).toEqual([]);
}, 30_000);

testWithDatabase("private states are kept apart, and first screens show them", async () => {
  const app = await start(at("first-screen-app"));
  const authenticate = (request: Request) => ({ id: new URL(request.url).searchParams.get("as") ?? request.headers.get("x-user") ?? "nobody" });
  await using one = await app.serve({ authenticate, timeouts: { idle: 0 } });
  await using two = await app.serve({ authenticate, timeouts: { idle: 0 } });
  for (const [server, user] of [[one, "o'hara"], [two, "ben"], [two, "o'hara"]] as const) {
    expect(await (await fetch(server.url, { headers: { "x-user": user } })).text()).toContain(`Notes of ${user}`);
  }
  await using sql = new SQL(app.url);
  const names = (await sql`select name from harpy_states where name not like '%slow%'`).map(({ name }: { name: string }) => name);
  expect(names.toSorted()).toEqual(['["mine","ben"]', '["mine","o\'hara"]', "shapes"]);
  expect(app.errors).toEqual([]);
}, 30_000);

testWithDatabase("the debugging view shows what another server did", async () => {
  const app = await start(at("batch-app"));
  await using one = await app.serve({ debug: true });
  await using two = await app.serve({ debug: true });
  const [watching, clicking] = [await app.open(one), await app.open(two)];
  await Promise.all([shows(watching, "0"), shows(clicking, "0")]);
  await watching.getByRole("button", { name: "Messages", exact: true }).click();
  await clicking.locator(".apart").click();
  const line = watching.locator("harpy-debug ol > li", { hasText: "another server" });
  await line.getByText("state: 0 → 1").waitFor();
  expect(app.errors).toEqual([]);
}, 30_000);
