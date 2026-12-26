import { serveApp } from "@harpy/bun";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

/** Measures what the page's process holds in memory, on Linux. Usage: bun memory.ts [boards] [row counts] */
const [boards = "virtual-page,virtual-background", counts = "0,1000,10000,30000,100000"] = Bun.argv.slice(2);

const app = await serveApp({ directory: import.meta.dir, port: 0 });
for (const board of boards.split(",")) {
  for (const count of counts.split(",").map(Number)) {
    const browser = await chromium.launch({ channel: "chrome" });
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(`${app.url}#${board}`);
    await page.locator(".show").waitFor();
    for (const seed of [1, 2]) {
      await page.evaluate(([count, seed]) => (globalThis as any).prepare(count, seed), [count, seed] as const);
      await page.click(".show");
      await page.waitForTimeout(1000 + count / 20);
    }
    const devtools = await page.context().newCDPSession(page);
    await devtools.send("HeapProfiler.collectGarbage");
    await page.waitForTimeout(300);
    const system = await browser.newBrowserCDPSession();
    const { processInfo } = await system.send("SystemInfo.getProcessInfo");
    const megabytes = processInfo.filter(({ type }) => type === "renderer").map(({ id }) =>
      Number(/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${id}/smaps_rollup`, "utf8"))![1]) / 1024);
    const elements = await page.evaluate(() => document.getElementsByTagName("*").length);
    console.log(`${String(count).padStart(7)} rows  ${board.padEnd(18)} ${Math.max(...megabytes).toFixed(0).padStart(5)} MB  ${elements} elements`);
    await browser.close();
  }
}
await app.stop(true);
