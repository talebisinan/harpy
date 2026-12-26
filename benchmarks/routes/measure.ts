import { serveApp } from "@harpy/bun";
import type { Page } from "playwright-core";
import { launchBrowser } from "../../test/browser/browser.ts";

// Measures the time from a click on a link until the next screen is in the page and the frame with it was made.
const ROUNDS = 30;
const ONE_WAY_MS = 50;

const server = await serveApp({ directory: new URL("../../examples/routes", import.meta.url).pathname, port: 0 });
const browser = await launchBrowser();

async function open(path: string, delay: number): Promise<Page> {
  const page = await browser.newPage();
  await page.routeWebSocket("**/harpy/connect", socket => {
    const target = socket.connectToServer();
    if (delay === 0) return;
    socket.onMessage(message => void setTimeout(() => target.send(message), delay));
    target.onMessage(message => void setTimeout(() => socket.send(message), delay));
  });
  await page.goto(new URL(path, server.url).href);
  await page.waitForFunction(() => document.querySelector("main h1") !== null && document.querySelector("[data-harpy-first-screen]") === null);
  return page;
}

/** Clicks the link, or goes back without one. */
const time = (page: Page, link: string | null, heading: string) => page.evaluate(([link, heading]) => new Promise<number>(resolve => {
  const start = performance.now();
  new MutationObserver((_, observer) => {
    if (document.querySelector("main h1")?.textContent !== heading) return;
    observer.disconnect();
    requestAnimationFrame(() => setTimeout(() => resolve(performance.now() - start)));
  }).observe(document.querySelector("main")!, { childList: true, subtree: true, characterData: true });
  if (link === null) history.back();
  else document.querySelector<HTMLElement>(link!)!.click();
}), [link, heading] as const);

const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1]!.toFixed(1);

const page = await open("/", 0);
const results: Record<string, number[]> = { "to a list of 60 links": [], "to one of them": [], "same screen, other values": [], "back to the list": [] };
for (let round = 0; round < ROUNDS; round++) {
  results["to a list of 60 links"]!.push(await time(page, 'a[href="/books"]', "All books"));
  results["to one of them"]!.push(await time(page, 'main a[href="/books/2"]', "Book 2"));
  results["same screen, other values"]!.push(await time(page, 'main a[href="/books/3"]', "Book 3"));
  await time(page, null, "Book 2");
  results["back to the list"]!.push(await time(page, null, "All books"));
  await time(page, null, "Home");
}
for (const [name, times] of Object.entries(results)) console.log(`${name}: ${median(times)} ms`);

const slow = await open("/", ONE_WAY_MS);
await slow.waitForTimeout(500);
console.log(`first visit to a runOn.both screen, server ${2 * ONE_WAY_MS} ms away: ${(await time(slow, 'a[href="/books"]', "All books")).toFixed(1)} ms`);
await time(slow, 'a[href="/"]', "Home");
console.log(`second visit: ${(await time(slow, 'a[href="/books"]', "All books")).toFixed(1)} ms`);

const pointed = await open("/", ONE_WAY_MS);
await pointed.waitForTimeout(500);
await pointed.hover('a[href="/books"]');
await pointed.waitForTimeout(100);
console.log(`first visit, pointed at the link 100 ms before: ${(await time(pointed, 'a[href="/books"]', "All books")).toFixed(1)} ms`);

await browser.close();
await server.stop(true);
