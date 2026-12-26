/** Measures how long the page stands still while a feature computes: bun benchmarks/responsiveness/run.ts */
import { launchBrowser } from "../../test/browser/browser.ts";
import { serveApp } from "../../packages/bun/src/index.ts";

const ROUNDS = 7;
const server = await serveApp({ directory: import.meta.dir, port: 0 });
const browser = await launchBrowser();
const page = await browser.newPage();
await page.goto(server.url.href);
await page.waitForSelector("#background button");

for (const place of ["page", "background"]) {
  const rounds: { total: number; frozen: number }[] = [];
  for (let round = 0; round < ROUNDS; round++) {
    rounds.push(await page.evaluate(async place => {
      const container = document.querySelector(`#${place}`)!;
      const start = performance.now();
      let last = start;
      let frozen = 0;
      const changed = new Promise<void>(resolve => {
        const observer = new MutationObserver(() => (observer.disconnect(), resolve()));
        observer.observe(container.querySelector("ol")!, { childList: true, subtree: true, characterData: true });
      });
      let running = true;
      const frame = (): void => {
        const now = performance.now();
        frozen = Math.max(frozen, now - last);
        last = now;
        if (running) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      container.querySelector("button")!.click();
      await changed;
      const total = performance.now() - start;
      await new Promise(resolve => setTimeout(resolve, 100));
      running = false;
      return { total, frozen };
    }, place));
    await page.reload();
    await page.waitForSelector("#background button");
  }
  const median = (values: number[]) => values.sort((a, b) => a - b)[ROUNDS >> 1]!.toFixed(0);
  console.log(`${place}: result after ${median(rounds.map(r => r.total))} ms, longest freeze ${median(rounds.map(r => r.frozen))} ms`);
}
await browser.close();
await server.stop(true);
