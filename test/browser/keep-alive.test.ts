import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import type { Screen } from "./keep-alive-fixture.tsx";
import { launchBrowser, VIEWPORT } from "./browser.ts";

declare const screen_: Screen;

let browser: Browser;
let fixture: string;

beforeAll(async () => {
  const entry = new URL("keep-alive-fixture.tsx", import.meta.url).pathname;
  fixture = await (await Bun.build({ entrypoints: [entry], target: "browser" })).outputs[0]!.text();
  browser = await launchBrowser();
});

afterAll(() => browser?.close());

async function start(inBatches: boolean): Promise<Page> {
  const page = await browser.newPage();
  await page.setContent(`${VIEWPORT}<div id="app"></div>`);
  await page.evaluate(inBatches => Object.assign(globalThis, { inBatches }), inBatches);
  await page.addScriptTag({ content: fixture });
  return page;
}

const scrollPositions = (page: Page) =>
  page.evaluate(() => [".scroll", ".many"].map(list => document.querySelector(list)!.scrollTop));
/** The browser moves a list a little when rows above turn out to be smaller than assumed. */
async function settledPositions(page: Page): Promise<number[]> {
  let positions = await scrollPositions(page);
  for (let unchanged = 0; unchanged < 3; ) {
    await page.waitForTimeout(100);
    const now = await scrollPositions(page);
    unchanged = Bun.deepEquals(now, positions) ? unchanged + 1 : 0;
    positions = now;
  }
  return positions;
}
const valueOf = (page: Page, selector: string) => page.locator(selector).inputValue();
const hide = (page: Page) => page.evaluate(() => screen_.setOpen(false));
const show = (page: Page) => page.evaluate(() => screen_.setOpen(true));

for (const inBatches of [false, true]) {
  const where = inBatches ? "off the page" : "in the page";

  test(`a hidden screen ${where} comes back as it was`, async () => {
    const page = await start(inBatches);
    await page.click(".count-top");
    await page.click(".count-plain");
    await page.click(".row-c .toggle");
    await page.click(".count-in-c", { clickCount: 2 });
    await page.fill(".row-c .note", "about c");
    await page.fill(".named", "Grace");
    await page.check(".box");
    await page.selectOption(".choice", "two");
    await page.fill(".inner", "inner text");
    await page.evaluate(() => {
      document.querySelector(".scroll")!.scrollTop = 30;
      document.querySelector(".many")!.scrollTop = 20_000;
    });
    const scrolled = await settledPositions(page);
    expect(scrolled[1]).toBeGreaterThan(19_000);
    for (let round = 0; round < 3; round++) {
      await hide(page);
      expect(await page.locator("main").innerHTML()).toBe("<i>Hidden</i>");
      await show(page);
      expect(await page.locator(".count-top").textContent()).toBe("1");
      expect(await page.locator(".count-plain").textContent()).toBe("0");
      expect(await page.locator(".count-in-c").textContent()).toBe("2");
      expect(await valueOf(page, ".row-c .note")).toBe("about c");
      expect(await valueOf(page, ".row-a .note")).toBe("");
      expect(await valueOf(page, ".named")).toBe("Grace");
      expect(await page.isChecked(".box")).toBe(true);
      expect(await valueOf(page, ".choice")).toBe("two");
      expect(await valueOf(page, ".inner")).toBe("inner text");
      expect(await settledPositions(page)).toEqual(scrolled);
    }
    // It still reacts, and what a person does is not undone.
    await page.click(".count-in-c");
    expect(await page.locator(".count-in-c").textContent()).toBe("3");
    await page.close();
  }, 20_000);

  test(`what changed while a screen ${where} was hidden counts`, async () => {
    const page = await start(inBatches);
    for (const row of ["b", "c"]) {
      await page.click(`.row-${row} .toggle`);
      await page.fill(`.row-${row} .note`, `about ${row}`);
    }
    await page.fill(".named", "Grace");
    await hide(page);
    await page.evaluate(() => (screen_.setItems(["d", "c", "new", "a"]), screen_.setName("Linus")));
    await show(page);
    expect(await page.locator("li").evaluateAll(all => all.map(row => [row.className, row.querySelector("input")!.value, row.querySelector("em") !== null])))
      .toEqual([["row-d", "", false], ["row-c", "about c", true], ["row-new", "", false], ["row-a", "", false]]);
    expect(await valueOf(page, ".named")).toBe("Linus");

    // A row that was gone for good starts anew.
    await page.evaluate(() => screen_.setItems(["b", "d"]));
    await hide(page);
    await show(page);
    expect(await valueOf(page, ".row-b .note")).toBe("");
    expect(await page.locator(".row-b em").count()).toBe(0);
    await page.close();
  }, 20_000);

  test(`a hidden part inside a hidden screen ${where} is kept too`, async () => {
    const page = await start(inBatches);
    await page.fill(".inner", "inner text");
    await page.evaluate(() => screen_.setInnerOpen(false));
    await hide(page);
    await show(page);
    expect(await page.locator(".inner").count()).toBe(0);
    await page.evaluate(() => screen_.setInnerOpen(true));
    expect(await valueOf(page, ".inner")).toBe("inner text");
    await page.close();
  }, 20_000);

  test(`only a Show that asks for it keeps anything, ${where}`, async () => {
    const page = await start(inBatches);
    await page.click(".row-c .toggle");
    await page.click(".count-in-c");
    // Closing a detail by hand is not hiding it.
    await page.click(".row-c .toggle");
    await page.click(".row-c .toggle");
    expect(await page.locator(".count-in-c").textContent()).toBe("0");
    await page.close();
  }, 20_000);
}
