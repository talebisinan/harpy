import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import type { LongLists } from "./ui-long-lists-fixture.tsx";
import { launchBrowser, VIEWPORT } from "./browser.ts";

declare const longLists: LongLists;

let browser: Browser;
let page: Page;
let fixture: string;
const errors: string[] = [];

beforeAll(async () => {
  const entry = new URL("ui-long-lists-fixture.tsx", import.meta.url).pathname;
  fixture = await (await Bun.build({ entrypoints: [entry], target: "browser", minify: { whitespace: true } })).outputs[0]!.text();
  browser = await launchBrowser();
});
afterAll(async () => {
  await browser?.close();
});

async function newPage(): Promise<void> {
  page = await browser.newPage();
  page.setDefaultTimeout(3000);
  page.on("pageerror", error => errors.push(error.message));
}

beforeEach(async () => {
  errors.length = 0;
  await newPage();
});
afterEach(async () => {
  await page.close();
  expect(errors).toEqual([]);
});

/** Lets everything end that a change sets off, some of it one frame later. */
const settle = () => page.evaluate(() => new Promise<void>(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 20)))));

async function show(kind: string, count: number): Promise<void> {
  // A new page, because the script can only run once in one.
  await page.close();
  await newPage();
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Lists</title>${VIEWPORT}</head><body><main id="app"></main></body></html>`);
  await page.addScriptTag({ content: fixture });
  await page.evaluate(([kind, count]) => longLists.show(kind, count), [kind, count] as const);
  await settle();
}

const part = (name: string) => page.locator(`[data-part="${name}"]`);
const item = (value: string) => page.locator(`[data-part="item"][data-value="${value}"]`);
const highlighted = () => page.evaluate(() =>
  [...document.querySelectorAll<HTMLElement>("[data-highlighted][data-part$=item], [data-part=item][data-focus]")]
    .map(each => each.textContent!.replace("*", "")).join());
const heard = () => page.evaluate(() => longLists.heard());

async function press(...keys: string[]): Promise<void> {
  for (const key of keys) {
    await page.keyboard.press(key);
    await settle();
  }
}
async function open(kind: string): Promise<void> {
  if (kind === "listbox") await part("content").focus();
  else await page.locator('[data-part="trigger"], [data-part="input"]').first().click();
  await settle();
}

/** How often the page asks or changes elements while one key is handled, and how many elements it gets back. */
async function workOfOneKey(key: string): Promise<number> {
  await page.evaluate(() => {
    const work = { count: 0 };
    Object.assign(globalThis, { work });
    const counted = (ask: Function) => function (this: unknown, ...given: unknown[]) {
      const answer = ask.apply(this, given);
      work.count += answer instanceof NodeList ? 1 + answer.length : 1;
      return answer;
    };
    const methods: [object, string[]][] = [
      [Element.prototype, ["getAttribute", "hasAttribute", "setAttribute", "removeAttribute", "toggleAttribute", "closest", "matches", "querySelector", "querySelectorAll"]],
      [Node.prototype, ["contains", "compareDocumentPosition"]],
      [Document.prototype, ["getElementById", "querySelector", "querySelectorAll"]],
    ];
    for (const [prototype, names] of methods) {
      for (const name of names) Object.assign(prototype, { [name]: counted((prototype as Record<string, Function>)[name]!) });
    }
    const properties: [object, string[]][] = [
      [Node.prototype, ["textContent"]], [Element.prototype, ["id"]], [HTMLElement.prototype, ["dataset", "hidden"]],
      [HTMLSelectElement.prototype, ["options"]], [HTMLOptionElement.prototype, ["value", "selected", "defaultSelected"]],
    ];
    for (const [prototype, names] of properties) {
      for (const name of names) {
        const property = Object.getOwnPropertyDescriptor(prototype, name)!;
        Object.defineProperty(prototype, name, {
          ...property, get: counted(property.get!), ...(property.set === undefined ? {} : { set: counted(property.set) }),
        });
      }
    }
  });
  const read = () => page.evaluate(() => (globalThis as unknown as { work: { count: number } }).work.count);
  const before = await read();
  await press(key);
  return await read() - before;
}

describe("the work for one ArrowDown does not grow with the number of options", () => {
  // Menus are left out: their machine asks the page for every item on each arrow key.
  for (const kind of ["listbox", "select", "combobox", "groupedCombobox"]) {
    test(kind, async () => {
      const work: number[] = [];
      for (const count of [500, 2000]) {
        await show(kind, count);
        await open(kind);
        await press("ArrowDown", "ArrowDown");
        const before = await highlighted();
        work.push(await workOfOneKey("ArrowDown"));
        expect(await highlighted()).not.toBe(before);
      }
      // Far less than one question for each of the 1500 options that the longer list has more.
      expect(work[1]! - work[0]!).toBeLessThan(100);
    }, 60_000);
  }
});

describe("the work for choosing with Enter does not grow with the number of options", () => {
  for (const kind of ["listbox", "select", "selectMultiple", "combobox", "groupedCombobox"]) {
    test(kind, async () => {
      const work: number[] = [];
      for (const count of [500, 2000]) {
        await show(kind, count);
        await open(kind);
        await press("ArrowDown", "ArrowDown");
        // Twice, because the first choice also replaces the empty one.
        await press("Enter");
        if (kind !== "listbox" && kind !== "selectMultiple") await open(kind);
        await press("ArrowDown");
        await heard();
        work.push(await workOfOneKey("Enter"));
        expect(await heard()).toHaveLength(1);
      }
      // The machine of a select itself reads the value of every option of the hidden select and writes whether it is chosen.
      const fromMachine = kind.startsWith("select") ? 2 * 1500 : 0;
      expect(work[1]! - work[0]!).toBeLessThan(fromMachine + 100);
    }, 60_000);
  }
});

/** The values that are chosen in the hidden select, and those that a reset would go back to. */
const chosen = () => page.evaluate(() => {
  const options = [...document.querySelector<HTMLSelectElement>("select[name=x]")!.options];
  return [options.filter(each => each.selected).map(each => each.value), options.filter(each => each.defaultSelected).map(each => each.value)];
});

describe("the hidden select follows each choice", () => {
  test("one choice", async () => {
    await show("select", 30);
    for (const [index, value] of [[3, "o3"], [7, "o7"], [1, "o1"]] as const) {
      await open("select");
      await press("Home", ...Array<string>(index).fill("ArrowDown"), "Enter");
      expect(await chosen()).toEqual([[value], [value]]);
    }
  });

  test("several choices, also taken back", async () => {
    await show("selectMultiple", 30);
    await open("selectMultiple");
    await press("Home", "Enter");
    expect(await chosen()).toEqual([["o0"], ["o0"]]);
    await press("ArrowDown", "ArrowDown", "Enter");
    expect(await chosen()).toEqual([["o0", "o2"], ["o0", "o2"]]);
    await press("Home", "Enter");
    expect(await chosen()).toEqual([["o2"], ["o2"]]);
    await press("ArrowDown", "ArrowDown", "Enter");
    expect(await chosen()).toEqual([[""], [""]]);
  });
});

const rename = (value: string, label: string) => page.evaluate(([value, label]) => longLists.rename(value, label), [value, label] as const);
const add = (index: number, value: string, label: string) =>
  page.evaluate(([index, value, label]) => longLists.add(index, value, label), [index, value, label] as const);
const remove = (value: string) => page.evaluate(value => longLists.remove(value), value);
const disable = (value: string) => page.evaluate(value => longLists.disable(value), value);
/** What a form would send for the select. */
const sent = () => page.evaluate(() => document.querySelector<HTMLSelectElement>("select[name=x]")!.value);

/** Presses ArrowDown until the option with this label is highlighted. Typing would filter a combobox. */
async function goTo(label: string): Promise<void> {
  for (let i = 0; i < 10 && await highlighted() !== label; i++) await press("ArrowDown");
  expect(await highlighted()).toBe(label);
}

/** Types until the option with this label is where the person is. */
async function find(kind: string, text: string): Promise<void> {
  if (kind === "combobox" || kind === "groupedCombobox") {
    await part("input").fill("");
    await part("input").pressSequentially(text);
    await settle();
    await press("ArrowDown");
  } else {
    // What was typed before is forgotten after a moment.
    await page.waitForTimeout(800);
    await page.keyboard.type(text);
    await settle();
  }
}

describe("options that change while the list is open", () => {
  for (const kind of ["listbox", "select", "combobox", "groupedCombobox"]) {
    test(`${kind}: a renamed one is shown, found by typing and chosen`, async () => {
      await show(kind, 30);
      await open(kind);
      await press("ArrowDown");
      await rename("o17", "Zebra");
      await settle();
      expect(await item("o17").textContent()).toStartWith("Zebra");
      await find(kind, "Zeb");
      expect(await highlighted()).toBe("Zebra");
      await press("Enter");
      expect(await heard()).toEqual([["o17"]]);
      if (kind === "select") {
        expect(await part("value-text").textContent()).toBe("Zebra");
        expect(await sent()).toBe("o17");
      }
      if (kind.endsWith("ombobox")) expect(await part("input").inputValue()).toBe("Zebra");
    });

    test(`${kind}: an added one is shown, found by typing and chosen`, async () => {
      await show(kind, 30);
      await open(kind);
      await press("ArrowDown");
      await add(12, "new", "Yak");
      await settle();
      expect(await item("new").isVisible()).toBe(true);
      await find(kind, "Yak");
      expect(await highlighted()).toBe("Yak");
      await press("Enter");
      expect(await heard()).toEqual([["new"]]);
      if (kind === "select") expect(await sent()).toBe("new");
    });

    test(`${kind}: a removed one is gone, and the arrows step over its place`, async () => {
      await show(kind, 30);
      await open(kind);
      await goTo("Option 4");
      await remove("o5");
      await settle();
      await press("ArrowDown");
      expect(await highlighted()).toBe("Option 6");
      await press("Enter");
      expect(await heard()).toEqual([["o6"]]);
    });

    test(`${kind}: a disabled one is stepped over`, async () => {
      await show(kind, 30);
      await open(kind);
      await goTo("Option 4");
      await disable("o5");
      await settle();
      expect(await item("o5").getAttribute("aria-disabled")).toBe("true");
      await press("ArrowDown");
      expect(await highlighted()).toBe("Option 6");
    });
  }

  test("only the highlighted option is marked, also after the list has changed", async () => {
    await show("listbox", 30);
    await open("listbox");
    await press("ArrowDown", "ArrowDown");
    await add(0, "new", "Yak");
    await settle();
    await press("ArrowDown", "ArrowDown");
    expect(await page.locator('[data-part="item"][data-highlighted]').count()).toBe(1);
    expect(await page.locator('[data-part="item-text"][data-highlighted]').count()).toBe(1);
    await press("Enter");
    expect(await page.locator('[data-part="item"][data-state="checked"]').count()).toBe(1);
    expect(await page.locator('[data-part="item-indicator"]:visible').count()).toBe(1);
    await press("ArrowDown", "Enter");
    expect(await page.locator('[data-part="item"][aria-selected="true"]').count()).toBe(1);
    expect(await page.locator('[data-part="item-indicator"]:visible').count()).toBe(1);
  });

  test("filtering hides the groups that have nothing left, also after a rename", async () => {
    await show("groupedCombobox", 30);
    await open("groupedCombobox");
    await part("input").pressSequentially("Zeb");
    await settle();
    expect(await page.locator('[data-part="item-group"]:visible').count()).toBe(0);
    await rename("o27", "Zebra");
    await settle();
    expect(await page.locator('[data-part="item-group"]:visible').allTextContents()).toEqual([expect.stringContaining("Group 2")]);
    expect(await page.locator('[data-part="item"]:visible').allTextContents()).toEqual(["Zebra"]);
  });

  test("menu and submenu: a renamed item is found by typing and chosen", async () => {
    await show("menu", 30);
    await open("menu");
    await rename("o17", "Zebra");
    await settle();
    await find("menu", "Zeb");
    expect(await highlighted()).toBe("Zebra");
    await press("Enter");
    expect(await heard()).toEqual([["o17"]]);

    await open("menu");
    await press("End", "ArrowRight");
    await find("menu", "Zeb");
    await press("Enter");
    expect(await heard()).toContainEqual(["sub-o17"]);
  });

  test("tree: a renamed entry is found by typing and chosen, and a removed one is stepped over", async () => {
    await show("tree", 30);
    await part("branch-control").focus();
    await press("ArrowDown");
    await rename("o17", "Zebra");
    await remove("o1");
    await settle();
    await press("ArrowDown");
    expect(await page.evaluate(() => document.activeElement!.textContent)).toBe("Option 2");
    await find("tree", "Zeb");
    expect(await page.evaluate(() => document.activeElement!.textContent)).toBe("Zebra");
    await press("Enter");
    expect(await heard()).toEqual([["o17"]]);
  });
});
