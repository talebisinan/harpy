import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { launchBrowser } from "./browser.ts";
import type { Views } from "./table-fill-fixture.tsx";

declare const views: Views;

let browser: Browser;
let fixture: string;

beforeAll(async () => {
  const { outputs } = await Bun.build({ entrypoints: [`${import.meta.dir}/table-fill-fixture.tsx`], target: "browser" });
  fixture = await outputs[0]!.text();
  browser = await launchBrowser();
});

afterAll(() => browser?.close());

async function open(): Promise<Page> {
  const page = await browser.newPage();
  await page.setContent(`<div id="app"></div>`);
  await page.addScriptTag({ content: fixture });
  return page;
}

describe.each([["in the page", false], ["as batches", true]] as const)("rows of a table %s", (_, asBatches) => {
  test("get to their places, around other parts and in a nested table", async () => {
    await using page = await open();
    const html = await page.evaluate(asBatches => {
      const app = document.querySelector("#app")!;
      const { rows, applyUpdates } = views.startNested(app, asBatches);
      return [[1, 2], [], [3]].map(next => {
        rows.set(next);
        applyUpdates();
        return app.innerHTML;
      });
    }, asBatches);

    const row = (text: string) => `<tr><td>${text}</td></tr>`;
    const table = (numbers: readonly number[]) => {
      const inner = numbers.map(n => row(`<table><tbody>${row(`inner ${n}.1`)}${row(`inner ${n}.2`)}</tbody><tfoot>${row(`inner foot ${n}`)}</tfoot></table>`));
      const part = (name: string) => numbers.map(n => row(`${name} ${n}`)).join("");
      return `<table><thead>${part("head")}</thead><tbody>${inner.join("")}</tbody><tfoot>${part("foot")}</tfoot></table>`;
    };
    expect(html).toEqual([table([1, 2]), table([]), table([3])]);
  });

  test("leave a table body that scrolls where it was when all are replaced", async () => {
    await using page = await open();
    const positions = await page.evaluate(asBatches => {
      const app = document.querySelector("#app")!;
      const { rows, applyUpdates } = views.startScrolling(app, asBatches);
      const body = app.querySelector("tbody")!;
      const set = (from: number) => {
        rows.set(Array.from({ length: 100 }, (_, i) => from + i));
        applyUpdates();
      };
      set(0);
      body.scrollTop = 500;
      const before = body.scrollTop;
      set(100);
      return [before, body.scrollTop, body.textContent!.startsWith("row 100")];
    }, asBatches);
    expect(positions).toEqual([500, 500, true]);
  });

  test("leave the table body in its place when one of them fails", async () => {
    await using page = await open();
    const result = await page.evaluate(asBatches => {
      const app = document.querySelector("#app")!;
      const { rows, title, applyUpdates } = views.startFailing(app, asBatches);
      let error = "";
      try {
        rows.set([1, 2, 3, 4]);
        applyUpdates();
      } catch (thrown) {
        error = String(thrown);
      }
      // A batch leaves with the next change.
      title.set("after");
      applyUpdates();
      const parts = [...app.querySelector("table")!.children].map(part => part.localName);
      return { error, parts, rows: app.querySelector("tbody")?.textContent, title: app.querySelector("h1")!.textContent };
    }, asBatches);
    expect(result).toEqual({ error: "Error: no row for 3", parts: ["thead", "tbody", "tfoot"], rows: "row 1row 2", title: "after" });
  });

  test("can find their table body in the document while they are made", async () => {
    await using page = await open();
    const found = await page.evaluate(asBatches => {
      const { rows, found, applyUpdates } = views.startLooking(document.querySelector("#app")!, asBatches);
      // Filled at first, and again after it was emptied.
      for (const next of [[1, 2], [], [3]]) {
        rows.set(next);
        applyUpdates();
      }
      return found;
    }, asBatches);
    // A view that runs apart from the page makes its rows before the page has them, so only the one on the page asks.
    expect(found).toEqual(asBatches ? [] : [true, true, true]);
  });

  test("join the page one by one if they hold custom elements", async () => {
    await using page = await open();
    const joined = await page.evaluate(asBatches => {
      const { rows, joined, applyUpdates } = views.startElements(document.querySelector("#app")!, asBatches);
      rows.set([1, 2, 3]);
      applyUpdates();
      return joined;
    }, asBatches);
    expect(joined).toEqual([1, 2, 3]);
  });

});
