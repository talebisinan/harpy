import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import type { Cases } from "./dom-fixture.tsx";
import { launchBrowser, VIEWPORT } from "./browser.ts";

declare const cases: Cases;

let browser: Browser;
let page: Page;
let fixture: string;

beforeAll(async () => {
  const entry = new URL("dom-fixture.tsx", import.meta.url).pathname;
  const result = await Bun.build({ entrypoints: [entry], target: "browser" });
  fixture = await result.outputs[0]!.text();
  browser = await launchBrowser();
});

afterAll(() => browser?.close());

beforeEach(async () => {
  page = await browser.newPage();
  await page.setContent(`${VIEWPORT}<div id="app"></div>`);
  await page.addScriptTag({ content: fixture });
  await page.evaluate(() => {
    const { mountCases } = globalThis as unknown as { mountCases(container: Element): Cases };
    Object.assign(globalThis, { cases: mountCases(document.querySelector("#app")!) });
  });
});

const article = (key: number) => page.locator(`article[data-key="${key}"]`);
const log = () => page.evaluate(() => cases.log.splice(0));

test("text can turn into elements and back between other live parts", async () => {
  const before = await article(2).innerHTML();
  expect(before).toStartWith('closed<b class="after">after 2</b>');
  await page.evaluate(() => (cases.open.set(2), cases.applyUpdates()));
  expect(await article(2).innerHTML()).toStartWith('<i>open</i><i>wide</i><b class="after">after 2</b><u>shown</u><button>');
  expect(await article(1).innerHTML()).toStartWith("closed<b");
  await page.evaluate(() => (cases.open.set(null), cases.applyUpdates()));
  expect(await article(2).innerHTML()).toBe(before);
});

test("events reach every listener from the target outwards, once", async () => {
  await article(2).locator("li").nth(1).click();
  expect(await log()).toEqual(["li 2.2", "article 2", "section"]);
  await article(3).locator("span").click();
  expect(await log()).toEqual(["button 3", "article 3", "section"]);
  await article(1).locator("input").fill("new");
  expect(await log()).toEqual(["focus 1", "input new"]);
});

test("a disabled button does not react", async () => {
  await page.evaluate(() => (cases.disabled.set(true), cases.applyUpdates()));
  await page.evaluate(() => document.querySelector<HTMLElement>("article span")!.click());
  expect(await log()).not.toContain("button 1");
});

test("copied controls start with their own values", async () => {
  const values = await page.locator("input").evaluateAll(all => all.map(input => (input as HTMLInputElement).value));
  expect(values).toEqual(["text 1", "text 2", "text 3"]);
  const chosen = await page.locator("select").evaluateAll(all => all.map(select => (select as HTMLSelectElement).value));
  expect(chosen).toEqual(["b", "b", "b"]);
});

test("a view inside another view gets its own events only", async () => {
  await page.evaluate(() => {
    const { mount } = globalThis as unknown as { mount(create: () => unknown, container: Element): () => void };
    const slot = document.querySelector("em")!;
    const inner = document.createElement("div");
    slot.append(inner);
    mount(() => ({ kind: "element", tag: "button", manyChildren: false, props: { id: "inner", onClick: () => cases.log.push("inner") } }), inner);
  });
  await page.click("#inner");
  expect(await log()).toEqual(["inner", "article 1", "section"]);
});

test("mounting again in the same container handles each event once", async () => {
  await page.evaluate(() => {
    cases.unmount();
    const { mountCases } = globalThis as unknown as { mountCases(container: Element): Cases };
    Object.assign(globalThis, { cases: mountCases(document.querySelector("#app")!) });
  });
  await article(1).locator("b").click();
  expect(await log()).toEqual(["article 1", "section"]);
});
