import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import type { Form } from "./typing-fixture.tsx";
import { browserName, launchBrowser, VIEWPORT } from "./browser.ts";

declare const form: Form;

let browser: Browser;
let page: Page;
let fixture: string;

beforeAll(async () => {
  const entry = new URL("typing-fixture.tsx", import.meta.url).pathname;
  fixture = await (await Bun.build({ entrypoints: [entry], target: "browser" })).outputs[0]!.text();
  browser = await launchBrowser();
});

afterAll(() => browser?.close());

beforeEach(async () => {
  page = await browser.newPage();
  await page.setContent(`${VIEWPORT}<div id="app"></div>`);
});

const show = () => page.addScriptTag({ content: fixture });
const log = () => page.evaluate(() => form.log.splice(0));

// Playwright can only compose text in Chrome.
test.skipIf(browserName !== "chrome")("text that is being composed is left alone until it is finished", async () => {
  await show();
  const upper = page.locator("#upper");
  const keyboard = await page.context().newCDPSession(page);
  const compose = (text: string) =>
    keyboard.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
  await upper.focus();
  await page.evaluate(() => {
    Object.assign(globalThis, { ended: 0 });
    document.addEventListener("compositionend", () => (globalThis as unknown as { ended: number }).ended++);
  });

  for (const text of ["n", "ni", "nih"]) {
    await compose(text);
    expect(await upper.inputValue()).toBe(text);
  }
  expect(await page.evaluate(() => form.text())).toBe("NIH");
  expect(await page.evaluate(() => (globalThis as unknown as { ended: number }).ended)).toBe(0);

  await keyboard.send("Input.insertText", { text: "nihao" });
  await page.waitForFunction(() => document.querySelector<HTMLInputElement>("#upper")!.value === "NIHAO");
  await page.keyboard.type("a");
  expect(await upper.inputValue()).toBe("NIHAOA");
});

for (const support of ["with", "without"]) {
  test(`a field keeps the focus and the cursor when its row moves, ${support} moveBefore`, async () => {
    if (support === "without") await page.evaluate(() => delete (Element.prototype as { moveBefore?: unknown }).moveBefore);
    await show();
    await page.locator(".row").nth(3).evaluate((field: HTMLInputElement) => {
      field.focus();
      field.setSelectionRange(2, 4);
    });
    // The first moves the row itself, the second the others around it.
    for (const order of [[4, 1, 2, 3], [3, 2, 1, 4], [2, 4, 3, 1]]) {
      await page.evaluate(order => form.setItems(order), order);
      const shown = await page.locator(".row").evaluateAll(all => all.map(field => (field as HTMLInputElement).value));
      expect(shown).toEqual(order.map(item => `item ${item}`));
      const focused = await page.evaluate(() => {
        const { value, selectionStart, selectionEnd } = document.activeElement as HTMLInputElement;
        return [value, selectionStart, selectionEnd];
      });
      expect(focused).toEqual(["item 4", 2, 4]);
    }
  });
}

test("preventdefault stops the browser, with or without a handler", async () => {
  await show();
  await page.click("b");
  expect(await log()).toEqual(["link"]);
  expect(new URL(page.url()).hash).toBe("");
  await page.evaluate(() => form.setGuarded(false));
  await page.click("b");
  expect(new URL(page.url(), "http://test").hash).toBe("#followed");

  const isPrevented = (selector: string) =>
    page.locator(selector).evaluate(element => !element.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true })));
  expect(await isPrevented("#drop")).toBe(true);
  expect(await isPrevented("a")).toBe(false);
});

test("preventdefault can name the keys it is for", async () => {
  await show();
  const area = page.locator("textarea");
  await area.pressSequentially("ab");
  await area.press("Enter");
  expect(await area.inputValue()).toBe("ab");
  await area.press("Shift+Enter");
  expect(await area.inputValue()).toBe("ab\n");
  expect(await log()).toEqual(["a", "b", "Enter", "Shift Shift", "Shift Enter"]);
});
