import { serveApp } from "@harpy/bun";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { launchBrowser } from "./browser.ts";

const directory = new URL("./first-screen-app", import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

async function start(user: { id: string } | null) {
  const errors: unknown[] = [];
  const server = await serveApp({ directory, port: 0, authenticate: () => user, onError: error => errors.push(error) });
  return { server, errors, [Symbol.asyncDispose]: () => server.stop(true) };
}

/** Everything a person can see, with what fields hold. */
const describe = () => ({
  html: document.querySelector("#shapes")!.innerHTML.replaceAll(/ (value|checked|selected)="[^"]*"/g, "").replace(/<textarea>[^]*?<\/textarea>/, ""),
  fields: Array.from(document.querySelectorAll<HTMLInputElement>("#shapes :is(input, textarea, select)"), ({ value, checked }) => [value, String(checked)]),
});

/** Keeps the server features from starting until the returned function is called. */
async function holdConnection(page: Page): Promise<() => void> {
  const connected = Promise.withResolvers<void>();
  await page.routeWebSocket("**/harpy/connect", async socket => {
    const early: (string | Buffer)[] = [];
    let send = (message: string | Buffer): void => void early.push(message);
    socket.onMessage(message => send(message));
    await connected.promise;
    const server = socket.connectToServer();
    send = message => server.send(message);
    early.forEach(send);
  });
  return connected.resolve;
}

test("the page arrives with its server features drawn, and early clicks count", async () => {
  await using app = await start({ id: "ada" });
  const page = await browser.newPage();
  page.on("pageerror", error => app.errors.push(error));
  page.on("dialog", dialog => (app.errors.push(dialog.message()), dialog.dismiss()));
  const connect = await holdConnection(page);
  const response = await page.goto(app.server.url.href);
  expect(response!.headers()["cache-control"]).toBe("no-store");
  expect(await page.locator("#shapes li").allTextContents())
    .toEqual(["<script>alert(1)</script> 4", "a & b 4", "\"quoted\" 'text' 4", "</textarea> 4"]);
  expect(await page.locator("#mine").innerHTML()).toContain("Notes of ada");
  expect(await page.locator("#slow").textContent()).toBe("Loading");
  expect(await page.locator("[data-harpy-feature=unknown]").textContent()).toBe("Untouched");
  const drawn = await page.evaluate(describe);

  await page.click(".count");
  connect();
  await page.waitForFunction(() => document.querySelector(".count")!.textContent === "1");
  const live = await page.evaluate(describe);
  expect({ ...live, html: live.html.replace('count">1<', 'count">0<') }).toEqual(drawn);
  expect(drawn.fields).toEqual([["", "false"], ['"typed" <b>', "false"], ["on", "true"], ["\nline </textarea><img src=x>", "undefined"], ["two", "undefined"]]);
  // The other features may still be on their way.
  await page.waitForFunction(() => document.querySelector("[data-harpy-first-screen]") === null);
  await page.locator("#slow i").waitFor();
  expect(await page.locator("#slow").textContent()).toBe("Slow state");
  await page.click(".add");
  await page.waitForFunction(() => document.querySelectorAll("#shapes li").length === 5);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  expect(app.errors).toEqual([]);
  await page.close();
}, 20_000);

test("a visitor only gets what visitors may see", async () => {
  await using app = await start(null);
  const html = await (await fetch(app.server.url)).text();
  expect(html).toContain("a &amp; b");
  expect(html).not.toContain("Notes of");
  expect(html).toContain('<div id="mine" data-harpy-feature="mine"></div>');
  expect(app.errors).toEqual([]);
});

test("a click counts even if the view arrives between pressing and letting go", async () => {
  await using app = await start({ id: "ada" });
  const page = await browser.newPage();
  const connect = await holdConnection(page);
  await page.goto(app.server.url.href);
  const button = (await page.locator(".count").boundingBox())!;
  await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2);
  await page.mouse.down();
  connect();
  await page.waitForFunction(() => document.querySelector("#shapes[data-harpy-first-screen]") === null);
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector(".count")!.textContent === "1");
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector(".count")!.textContent === "2");
  await page.waitForTimeout(100);
  expect(await page.locator(".count").textContent()).toBe("2");
  expect(app.errors).toEqual([]);
}, 10_000);

test("if the screen changed until the view arrives, links and text still count, but no button", async () => {
  await using app = await start({ id: "ada" });
  const [page, other] = [await browser.newPage(), await browser.newPage()];
  const connect = await holdConnection(page);
  await page.goto(app.server.url.href);
  await page.click(".count");
  await page.locator("[name=note]").pressSequentially("early");
  const link = (await page.locator("a").boundingBox())!;
  await page.mouse.move(link.x + link.width / 2, link.y + link.height / 2);
  await page.mouse.down();
  await other.goto(app.server.url.href);
  await other.waitForFunction(() => document.querySelector("#shapes[data-harpy-first-screen]") === null);
  await other.click(".add");
  await other.waitForFunction(() => document.querySelectorAll("#shapes li").length === 5);
  connect();
  await page.waitForFunction(() => document.querySelectorAll("#shapes li").length === 5);
  await page.mouse.up();
  await page.waitForFunction(() => location.hash === "#there");
  expect(await page.locator("[name=note]").inputValue()).toBe("early");
  expect(await page.locator(".count").textContent()).toBe("0");
  expect(app.errors).toEqual([]);
}, 10_000);
