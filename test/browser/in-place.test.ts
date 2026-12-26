import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { launchBrowser, VIEWPORT } from "./browser.ts";

const root = new URL("../..", import.meta.url).pathname;

async function bundle(entry: string): Promise<string> {
  const result = await Bun.build({ entrypoints: [root + entry], target: "browser" });
  return result.outputs[0]!.text();
}

let browser: Browser;
let page: Page;
let example: string;
let fixture: string;
let errors: string[];

beforeAll(async () => {
  [example, fixture] = await Promise.all([bundle("examples/basics/main.tsx"), bundle("test/browser/fixture.tsx")]);
  browser = await launchBrowser();
});

beforeEach(async () => {
  errors = [];
  page = await browser.newPage();
  page.on("pageerror", error => errors.push(error.message));
  await page.setContent(`${VIEWPORT}<div id="app"></div>`);
});

afterAll(() => browser?.close());

/** Performs `action` and reports which nodes the browser saw change. */
async function mutationsDuring(action: () => Promise<unknown>) {
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {});
    observer.observe(document.querySelector("#app")!, {
      subtree: true, childList: true, characterData: true, attributes: true,
    });
    Object.assign(globalThis, { observer });
  });
  await action();
  return page.evaluate(() => {
    const { observer } = globalThis as unknown as { observer: MutationObserver };
    const records = observer.takeRecords();
    observer.disconnect();
    return records.map(({ type, target, addedNodes }) => ({
      type, text: target.textContent, added: addedNodes.length,
    }));
  });
}

test("the counter changes two text nodes and nothing else", async () => {
  await page.addScriptTag({ content: example });
  await page.evaluate(() => Object.assign(globalThis, { nodes: [...document.querySelectorAll("#app *")] }));
  const mutations = await mutationsDuring(() =>
    page.evaluate(async () => {
      document.querySelector<HTMLButtonElement>(".counter button")!.click();
      await Promise.resolve();
      const { observer } = globalThis as unknown as { observer: MutationObserver };
      const seen = observer.takeRecords();
      observer.takeRecords = () => seen;
    }),
  );
  expect(mutations).toEqual([
    { type: "characterData", text: "1", added: 0 },
    { type: "characterData", text: "2", added: 0 },
  ]);
  const same = await page.evaluate(() => {
    const now = [...document.querySelectorAll("#app *")];
    const { nodes } = globalThis as unknown as { nodes: Element[] };
    return now.length === nodes.length && now.every((node, i) => node === nodes[i]);
  });
  expect(same).toBe(true);
  expect(errors).toEqual([]);
});

test("the shopping list keeps its rows through real use", async () => {
  await page.addScriptTag({ content: example });
  const names = () => page.locator(".name").allTextContents();
  await page.evaluate(() => {
    document.querySelectorAll("li").forEach(row => Object.assign(row, { original: row.dataset["id"] }));
  });

  await page.fill(".shopping input", "Dates");
  await page.press(".shopping input", "Enter");
  expect(await names()).toEqual(["Apples", "Bread", "Cheese", "Dates"]);
  expect(await page.inputValue(".shopping input")).toBe("");

  await page.click(".reverse");
  await page.click('li[data-id="2"] .more');
  await page.click('li[data-id="1"] .remove');
  expect(await names()).toEqual(["Dates", "Cheese", "Bread"]);
  expect(await page.textContent(".total")).toBe("4");
  const originals = await page.evaluate(() =>
    [...document.querySelectorAll("li")].map(row => (row as unknown as { original?: string }).original ?? null),
  );
  expect(originals).toEqual([null, "3", "2"]);

  for (const id of [2, 3, 4]) await page.click(`li[data-id="${id}"] .remove`);
  expect(await page.textContent(".shopping")).toContain("Nothing to buy.");
  expect(errors).toEqual([]);
});

test("300 random list changes keep order and node identity", async () => {
  await page.addScriptTag({ content: fixture });
  const failure = await page.evaluate(() => {
    type Fixture = {
      items: { set(value: number[]): void };
      visible: { set(value: boolean): void };
      applyUpdates(): void;
      unmount(): void;
    };
    const container = document.querySelector("#app")!;
    const list = (globalThis as unknown as { mountList(c: Element): Fixture }).mountList(container);
    let seed = 1;
    const random = (limit: number) => (seed = (seed * 16807) % 2147483647) % limit;
    let previous = new Map<string, Element>();

    for (let round = 0; round < 300; round++) {
      const pool = Array.from({ length: 30 }, (_, n) => n);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = random(i + 1);
        [pool[i], pool[j]] = [pool[j]!, pool[i]!];
      }
      const keys = pool.slice(0, random(31));
      const visible = random(2) === 0;
      list.items.set(keys);
      list.visible.set(visible);
      list.applyUpdates();

      const expected = ["I", ...keys.flatMap(n => [
        ...(n % 4 === 0 ? [] : [`B${n}`]),
        ...(n % 3 === 0 && visible ? [`U${n}`] : []),
      ]), "svg"];
      const elements = [...container.children] as HTMLElement[];
      const actual = elements.map(node => node.tagName + (node.dataset["key"] ?? ""));
      if (actual.join() !== expected.join()) return `round ${round}: ${actual} instead of ${expected}`;

      const now = new Map(elements.filter(node => node.tagName === "B").map(node => [node.dataset["key"]!, node]));
      for (const [key, node] of now) {
        if (previous.has(key) && previous.get(key) !== node) return `round ${round}: row ${key} was recreated`;
      }
      previous = now;
    }
    if (!(container.querySelector("circle") instanceof SVGCircleElement)) return "svg child has the wrong namespace";
    list.unmount();
    return container.childNodes.length === 0 ? null : "unmount left nodes behind";
  });
  expect(failure).toBeNull();
  expect(errors).toEqual([]);
});

test("a cleanup that reads and sets a state runs once each time", async () => {
  await page.addScriptTag({ content: fixture });
  await page.evaluate(() => {
    const { mountCleanups } = globalThis as unknown as { mountCleanups: (container: Element) => object };
    Object.assign(globalThis, { runs: mountCleanups(document.querySelector("#app")!) });
  });
  for (let round = 1; round <= 3; round++) {
    await page.getByRole("button", { name: "Next" }).click();
    await page.waitForFunction(round => document.querySelector("output")!.textContent === `${round} ${round} ${round}`, round, { timeout: 2_000 });
    expect(await page.evaluate(() => (globalThis as unknown as { runs: object }).runs))
      .toEqual({ effect: round + 1, content: round + 1, stopping: round + 1 });
  }
  expect(errors).toEqual([]);
}, 10_000);
