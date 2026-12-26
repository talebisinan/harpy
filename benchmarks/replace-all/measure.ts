import { serveApp } from "@harpy/bun";
import type { Page } from "playwright-core";
import { launchBrowser } from "../../test/browser/browser.ts";
import { buildOrders } from "./orders.ts";

/*
 * Measures from a real click until the screen shows only new data, and until
 * every row on the page does. Usage: bun measure.ts [boards] [row counts] [show|load] [CPU slowdown]
 */
const [boards = "for-page,for-background,virtual-page,virtual-background", counts = "100,1000,10000,30000", action = "show", slowdown = "1"] = Bun.argv.slice(2);
const ROUNDS = 5;

interface Timing {
  readonly visible: number;
  readonly complete: number;
  readonly longestFrame: number;
}

const app = await serveApp({ directory: import.meta.dir, port: 0 });
let orders = "[]";
const site = Bun.serve({
  port: 0,
  hostname: "localhost",
  fetch: request => {
    const { pathname, search } = new URL(request.url);
    // Passes compressed files on as they are.
    if (pathname !== "/orders") return fetch(new URL(pathname + search, app.url), { decompress: false });
    return new Response(orders, { headers: { "content-type": "application/json" } });
  },
});
const browser = await launchBrowser();

/** Runs in the page. Checks on every frame which data is on screen. */
function watchNextClick(seed: number, count: number): Promise<Timing> {
  return new Promise(resolve => {
    addEventListener("click", ({ timeStamp }) => {
      let visible = 0;
      let last = timeStamp;
      let longestFrame = 0;
      const isNew = (row: Element) => Math.floor(Number(row.firstChild!.textContent) / 1_000_000) === seed;
      const rowsOnScreen = () => {
        const middle = innerWidth / 2;
        const found = new Set<Element | null>();
        for (let y = 40; y < innerHeight; y += 20) found.add(document.elementFromPoint(middle, y)?.closest(".row") ?? null);
        return [...found];
      };
      const afterPaint = (then: (time: number) => void) => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = () => then(performance.now());
        port2.postMessage(null);
      };
      const check = () => {
        const now = performance.now();
        longestFrame = Math.max(longestFrame, now - last);
        last = now;
        const rows = visible > 0 ? [] : rowsOnScreen();
        if (visible === 0 && rows.length > 0 && rows.every(row => row !== null && isNew(row))) {
          visible = -1;
          afterPaint(time => (visible = time - timeStamp));
        }
        const all = document.getElementsByClassName("row");
        // Huge lists and tables hold only the rows near the screen.
        const isAll = all.length === count || count > 10_000 || all[0]?.localName === "tr";
        const isComplete = visible !== 0 && isAll && [0, all.length >> 1, all.length - 1].every(i => isNew(all[i]!));
        if (!isComplete) requestAnimationFrame(check);
        else afterPaint(time => resolve({ visible: visible > 0 ? visible : time - timeStamp, complete: time - timeStamp, longestFrame }));
      };
      requestAnimationFrame(check);
    }, { once: true, capture: true });
  });
}

async function replace(page: Page, count: number, seed: number): Promise<Timing> {
  if (action === "show") await page.evaluate(([count, seed]) => (globalThis as any).prepare(count, seed), [count, seed] as const);
  else orders = JSON.stringify(buildOrders(count, seed));
  const timing = page.evaluate(`(${watchNextClick})(${seed}, ${count})`) as Promise<Timing>;
  await page.waitForTimeout(150);
  await page.click(`.${action}`);
  return timing;
}

const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1]!.toFixed(0).padStart(6);

for (const count of counts.split(",").map(Number)) {
  for (const board of boards.split(",")) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.on("pageerror", error => console.error(error));
    // Only Chrome can slow the CPU down, so others run unless that is asked for.
    if (slowdown !== "1") {
      const devtools = await page.context().newCDPSession(page);
      await devtools.send("Emulation.setCPUThrottlingRate", { rate: Number(slowdown) });
    }
    await page.goto(`${site.url}#${board}`);
    await page.locator(".show").waitFor();
    const first = await replace(page, count, 1);
    const later: Timing[] = [];
    for (let round = 0; round < ROUNDS; round++) later.push(await replace(page, count, round + 2));
    const column = (name: keyof Timing) => median(later.map(timing => timing[name]));
    console.log(
      `${String(count).padStart(6)} rows  ${board.padEnd(16)} on screen ${column("visible")} ms  everywhere ${column("complete")} ms` +
      `  longest frame ${column("longestFrame")} ms  first time ${median([first.visible])} ms`,
    );
    await page.close();
  }
}
await browser.close();
await Promise.all([site.stop(true), app.stop(true)]);
