import { serveApp } from "@harpy/bun";
import { expect, test } from "bun:test";
import { startSlowNetwork } from "./slow-network.ts";
import { launchBrowser } from "./browser.ts";

declare global {
  var mixes: string[];
  var showDay: (day: number) => void;
}

test("a batch changes the rows on screen of a huge list in one frame with a server view", async () => {
  const errors: unknown[] = [];
  await using server = await serveApp({
    directory: new URL("./batch-list-app", import.meta.url).pathname,
    port: 0,
    onError: error => errors.push(error),
  });
  using network = startSlowNetwork(server.port!);
  await using browser = await launchBrowser();
  const page = await browser.newPage();
  page.on("pageerror", error => errors.push(error));
  await page.goto(network.url);
  await page.waitForFunction(() => document.querySelector("h1") && document.querySelectorAll(".order").length > 50);
  network.setRoundTrip(100);

  await page.evaluate(() => {
    globalThis.mixes = [];
    const check = () => {
      const day = document.querySelector("h1")!.textContent;
      for (const row of document.querySelectorAll(".order")) {
        if (row.getBoundingClientRect().top >= innerHeight) break;
        if (!row.textContent!.startsWith(`day ${day} `)) mixes.push(`${day}: ${row.textContent}`);
      }
    };
    new MutationObserver(check).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  for (const day of [1, 2, 3]) {
    await page.evaluate(day => showDay(day), day);
    await page.waitForFunction(day => document.querySelector("h1")!.textContent === String(day), day);
    expect(await page.locator(".order").first().textContent()).toBe(`day ${day} order 0`);
  }
  expect(await page.evaluate(() => mixes)).toEqual([]);
  expect(errors).toEqual([]);
}, 30_000);
