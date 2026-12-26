import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { browserName, isPhone, launchBrowser, VIEWPORT } from "./browser.ts";

interface Fixture {
  mountAs(kind: "rows" | "table"): void;
  show(count: number, version: number): void;
  unmount(): void;
}
declare const list: Fixture;

let browser: Browser;
let page: Page;
let script: string;
const errors: string[] = [];

beforeAll(async () => {
  const built = await Bun.build({ entrypoints: [`${import.meta.dir}/virtual-list-fixture.tsx`], target: "browser" });
  script = await built.outputs[0]!.text();
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

beforeEach(async () => {
  errors.length = 0;
  await page?.close();
  page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on("pageerror", error => errors.push(error.message));
  await open("rows");
});

async function open(kind: "rows" | "table") {
  const style = "body { margin: 0 } .row { height: 30px } table { border-spacing: 0 } td, th { padding: 0 }";
  // The window stays the same, so a list from before would look like the new one.
  await page.evaluate(() => Reflect.deleteProperty(globalThis, "list"));
  await page.setContent(`${VIEWPORT}<style>${style}</style><main id="app"></main>`);
  await page.addScriptTag({ content: script, type: "module" });
  await page.waitForFunction(() => "list" in globalThis);
  await page.evaluate(kind => list.mountAs(kind), kind);
}

const show = (count: number, version: number) =>
  page.evaluate(([count, version]) => list.show(count, version), [count, version] as const);

/** All texts, once nothing has changed for a while. */
async function texts(): Promise<string[]> {
  const read = () => page.locator(".name").allTextContents();
  let previous = await read();
  for (;;) {
    await page.waitForTimeout(120);
    const now = await read();
    if (Bun.deepEquals(now, previous)) return now;
    previous = now;
  }
}
const expected = (count: number, version: number) => Array.from({ length: count }, (_, i) => `v${version} item ${i}`);

/** Replaces the data and reports what is on screen after `frames` painted frames. */
const showFor = (count: number, version: number, frames: number) =>
  page.evaluate(([count, version, frames]) => new Promise<string[]>(resolve => {
    list.show(count, version);
    const read = (left: number) => requestAnimationFrame(() => setTimeout(() => {
      if (left > 1) return read(left - 1);
      const names = new Set<string>();
      for (let y = 5; y < innerHeight; y += 15) {
        names.add(document.elementFromPoint(10, y)?.closest(".row")?.querySelector(".name")?.textContent ?? "nothing");
      }
      resolve([...names]);
    }));
    read(frames);
  }), [count, version, frames] as const);

test("the next frame shows only new data, at the top, in the middle and at the end", async () => {
  await show(5000, 1);
  await texts();
  for (const [version, position] of [[2, 0], [3, 0.5], [4, 1]] as const) {
    await page.evaluate(position => scrollTo(0, position * document.documentElement.scrollHeight), position);
    await page.waitForTimeout(200);
    const names = await showFor(5000, version, 1);
    expect(names.length).toBeGreaterThanOrEqual(20);
    expect(names.filter(name => !name.startsWith(`v${version} `))).toEqual([]);
  }
  expect(await texts()).toEqual(expected(5000, 4));
  expect(errors).toEqual([]);
});

test("a much shorter list is on screen after two or three frames, also when scrolled far down", async () => {
  await show(5000, 1);
  await texts();
  await page.evaluate(() => scrollTo(0, 1e9));
  await page.waitForTimeout(200);
  // The browser scrolls back to the new end first, and renders the rows there one frame later.
  // WebKit takes another one for a group that is only partly on screen.
  const names = await showFor(320, 2, browserName === "webkit" ? 3 : 2);
  expect(names.filter(name => !name.startsWith("v2 "))).toEqual([]);
  expect(await texts()).toEqual(expected(320, 2));
});

test("scrolling into rows that are not filled yet fills them first", async () => {
  await show(9000, 1);
  await page.evaluate(() => scrollTo(0, 150_000));
  await page.waitForFunction(() => document.elementFromPoint(10, 300)?.closest(".row") !== null);
  expect(await texts()).toEqual(expected(9000, 1));
});

/** What is on screen, from top to bottom. */
const onScreen = () => page.evaluate(() => {
  const names: string[] = [];
  for (let y = 1; y < innerHeight; y += 30) names.push(document.elementFromPoint(10, y)?.closest(".row")?.querySelector(".name")?.textContent ?? "nothing");
  return names;
});

for (const kind of ["rows", "table"] as const) {
  test(`100,000 ${kind} show the right items anywhere, with few of them in the page`, async () => {
    await open(kind);
    await show(100_000, 1);
    await page.waitForTimeout(200);
    for (const [version, position] of [[1, 0.3], [2, 0.999], [3, 0.5], [4, 0.01]] as const) {
      await page.evaluate(position => scrollTo(0, position * document.documentElement.scrollHeight), position);
      await page.waitForTimeout(200);
      const top = await page.evaluate(() => Math.floor((scrollY + 1 - (document.querySelector("thead")?.offsetHeight ?? 0)) / 30));
      const count = await page.evaluate(() => Math.ceil((innerHeight - 1) / 30));
      expect(await onScreen()).toEqual(Array.from({ length: count }, (_, i) => `v${version} item ${top + i}`));
      expect((await showFor(100_000, version + 1, 1)).filter(name => !name.startsWith(`v${version + 1} `))).toEqual([]);
      await page.waitForTimeout(200);
      expect(await page.locator(".row").count()).toBeLessThanOrEqual(count * 15);
    }
    // Every group has its real height, seen or not, so the scrollbar is right.
    expect(await page.evaluate(() => Math.abs(document.querySelector("#app")!.scrollHeight - 3_000_000))).toBeLessThan(100);
    expect(errors).toEqual([]);
  });
}

test("a list keeps working while it grows beyond the limit and shrinks again", async () => {
  await show(300, 1);
  await show(12_000, 2);
  await texts();
  expect(await page.locator(".row").count()).toBeLessThan(300);
  await show(9000, 3);
  expect(await texts()).toEqual(expected(9000, 3));
  await show(12_000, 4);
  await texts();
  expect(await page.locator(".row").count()).toBeLessThan(300);
  await show(40, 5);
  expect(await texts()).toEqual(expected(40, 5));
});

test("scrolling through a huge list step by step never shows a wrong row", async () => {
  await show(20_000, 1);
  await page.waitForTimeout(200);
  for (let step = 0; step < 25; step++) {
    if (isPhone) await page.evaluate(() => scrollBy(0, 450));
    else await page.mouse.wheel(0, 450);
    await page.waitForTimeout(40);
    const top = await page.evaluate(() => Math.floor((scrollY + 1) / 30));
    // On a busy computer, WebKit can draw rows a frame late. They may be missing for that moment, but never wrong.
    const names = (await onScreen()).filter(name => browserName !== "webkit" || name !== "nothing");
    const seen = names.map(name => Number(name.split(" ").at(-1)));
    // The page may still be scrolling between the two readings.
    expect(seen.every((n, i) => i === 0 || n === seen[i - 1]! + 1)).toBe(true);
    expect(Math.abs(seen[0]! - top)).toBeLessThan(20);
  }
  await page.waitForTimeout(200);
  expect(await onScreen()).not.toContain("nothing");
});

test("60 random replacements end with exactly the last data", async () => {
  let seed = 7;
  const random = (limit: number) => (seed = (seed * 16807) % 2147483647) % limit;
  for (let version = 1; version <= 60; version++) {
    const count = random(4) === 0 ? random(5) : random(1500);
    await show(count, version);
    await page.evaluate(position => scrollTo(0, position), random(30_000));
    if (random(3) === 0) await page.waitForTimeout(random(60));
    if (version % 10 === 0) expect(await texts()).toEqual(expected(count, version));
  }
  expect(errors).toEqual([]);
  await page.evaluate(() => list.unmount());
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => document.querySelector("#app")!.childNodes.length)).toBe(0);
});

test("elements, focus and typed text stay at their position", async () => {
  await show(200, 1);
  await texts();
  await page.locator("input").nth(3).fill("half-typed");
  await page.evaluate(() => Object.assign(globalThis, { before: [...document.querySelectorAll(".row")] }));
  await show(200, 2);
  await texts();
  const kept = await page.evaluate(() => {
    const { before } = globalThis as unknown as { before: Element[] };
    return [...document.querySelectorAll(".row")].every((row, i) => row === before[i]);
  });
  expect(kept).toBe(true);
  expect(await page.locator("input").nth(3).inputValue()).toBe("half-typed");
  expect(await page.evaluate(() => [...document.querySelectorAll("input")].indexOf(document.activeElement as HTMLInputElement))).toBe(3);
});

test("a click reaches the item that is shown now", async () => {
  await show(200, 1);
  await show(200, 2);
  await texts();
  await page.locator("button").nth(150).click();
  expect(await page.evaluate(() => document.title)).toBe("v2 item 150");
});

test("find-in-page reaches rows off screen", async () => {
  await show(3000, 1);
  await texts();
  expect(await page.evaluate(() => (window as unknown as { find(text: string): boolean }).find("v1 item 2750"))).toBe(true);
  await page.waitForFunction(() => scrollY > 50_000);
});

test.skipIf(browserName !== "chrome")("a screen reader gets rows off screen", async () => {
  // Chrome does this extra work only while assistive technology is in use.
  await using reading = await launchBrowser(["--force-renderer-accessibility"]);
  page = await reading.newPage();
  await open("rows");
  await show(1000, 1);
  await texts();
  const devtools = await page.context().newCDPSession(page);
  const { nodes } = await devtools.send("Accessibility.getFullAXTree");
  const names = new Set(nodes.map(node => String(node.name?.value)));
  expect(expected(1000, 1).filter(name => !names.has(name))).toEqual([]);
});
