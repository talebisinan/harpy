import { serveApp } from "@harpy/bun";
import type { Page } from "playwright-core";
import { launchBrowser } from "../../test/browser/browser.ts";
import { startSlowNetwork } from "../../test/browser/slow-network.ts";

// Measures the first answer of the server, scrolling to far places and searching in examples/orders, and the memory for each open page.
const ROUNDS = 15;
const PAGES = 20;

const server = await serveApp({ directory: new URL("../../examples/orders", import.meta.url).pathname, port: 0 });
using network = startSlowNetwork(Number(server.url.port));
const browser = await launchBrowser();
const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1]!.toFixed(0);

async function open(url: string): Promise<Page> {
  const page = await browser.newPage();
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector(".order") !== null && document.querySelector("[data-harpy-first-screen]") === null);
  return page;
}

/** Scrolls to a place and waits until rows cover the screen. */
const jump = (page: Page, place: number) => page.evaluate(place => new Promise<number>(resolve => {
  const start = performance.now();
  scrollTo(0, place * document.documentElement.scrollHeight);
  const look = () => requestAnimationFrame(() => {
    const isCovered = [0.05, 0.5, 0.95].every(at => document.elementFromPoint(60, innerHeight * at)?.closest(".order"));
    if (isCovered) resolve(performance.now() - start);
    else look();
  });
  look();
}), place);

/** Types a search and waits for its first row. */
const search = (page: Page, name: string) => page.evaluate(name => new Promise<number>(resolve => {
  const start = performance.now();
  const field = document.querySelector<HTMLInputElement>("[type=search]")!;
  field.value = name;
  field.dispatchEvent(new InputEvent("input", { bubbles: true }));
  const look = () => requestAnimationFrame(() => {
    if (document.querySelector(".order b")?.textContent?.startsWith(name)) resolve(performance.now() - start);
    else look();
  });
  look();
}), name);

const answers: number[] = [];
for (let round = 0; round < ROUNDS; round++) {
  const start = performance.now();
  await (await fetch(server.url)).text();
  answers.push(performance.now() - start);
}
console.log(`first answer with 100 rows: ${median(answers)} ms`);

for (const roundTrip of [0, 100]) {
  network.setRoundTrip(roundTrip);
  const page = await open(network.url);
  const jumps: number[] = [];
  for (let round = 1; round <= ROUNDS; round++) {
    jumps.push(await jump(page, (round * 0.377) % 1));
    await page.waitForTimeout(100);
  }
  await page.evaluate(() => scrollTo(0, 0));
  const searches: number[] = [];
  for (const name of ["Ada 1", "Ben 2", "Cleo 3", "Dan 4", "Eva 5", "Finn 6", "Gus 7"]) searches.push(await search(page, name));
  console.log(`server ${roundTrip} ms away: scroll far ${median(jumps)} ms, search ${median(searches)} ms`);
  await page.close();
}

const used = () => (Bun.gc(true), process.memoryUsage().heapUsed / 1e6);
const before = used();
for (let count = 0; count < PAGES; count++) await open(server.url.href);
await Bun.sleep(300);
console.log(`memory of the server for each open page: ${((used() - before) / PAGES).toFixed(2)} MB`);

await browser.close();
await server.stop(true);
process.exit(0);
