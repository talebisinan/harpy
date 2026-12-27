import { afterAll, beforeAll, expect, test } from "bun:test";
import { liveExpressions } from "@harpy/bun";
import type { Browser } from "playwright-core";
import { launchBrowser } from "./browser.ts";
import type { Started, StartChoices, StartedNotes } from "./prepared-fixture.tsx";

let browser: Browser;
/** The same view as it was written, and as a build prepares it. */
let written: string;
let prepared: string;

beforeAll(async () => {
  const entry = `${import.meta.dir}/prepared-fixture.tsx`;
  const build = async (plugins: Bun.BunPlugin[], development: boolean) => {
    const define = { "process.env.NODE_ENV": JSON.stringify(development ? "development" : "production") };
    const { outputs } = await Bun.build({ entrypoints: [entry], target: "browser", plugins, define, minify: !development });
    return outputs[0]!.text();
  };
  [written, prepared] = await Promise.all([build([], true), build([liveExpressions], false)]);
  browser = await launchBrowser();
});

afterAll(() => browser?.close());

/** Shows the view, changes its items and returns what there was to see after each change. */
async function run(script: string, asBatches: boolean) {
  const page = await browser.newPage();
  await page.setContent(`<div id="app"></div>`);
  await page.addScriptTag({ content: script });
  const result = await page.evaluate(asBatches => {
    const { start } = globalThis as unknown as { start(container: Element, asBatches: boolean): Started };
    const app = document.querySelector("#app")!;
    const { items, picked, applyUpdates } = start(app, asBatches);
    const seen: unknown[] = [];
    const show = (next: Parameters<typeof items.set>[0]) => {
      items.set(next);
      applyUpdates();
      const inputs = [...app.querySelectorAll("input")].map(input => [input.value, input.checked]);
      const shapes = [...app.querySelectorAll("circle, rect")].map(shape => shape.namespaceURI);
      seen.push([app.innerHTML, inputs, shapes]);
    };
    // Each row has a text where the one before has none, and the other way round.
    show([{ id: 1, label: "one" }, { id: 2, label: null }, { id: 3, label: 3 }, { id: 4, label: true }]);
    show([{ id: 1, label: "one" }, { id: 2, label: "two" }, { id: 3, label: false }, { id: 4, label: 0 }, { id: 5, label: null }]);
    show([{ id: 5, label: "x" }, { id: 2, label: "" }, { id: 1, label: null }]);
    show([{ id: 6, label: null }, { id: 7, label: "" }, { id: 8, label: "eight" }, { id: 9, label: null }]);
    app.querySelector<HTMLElement>("li")!.click();
    let error = "";
    try {
      show([{ id: 1, label: "" }, { id: 1, label: "" }]);
    } catch (thrown) {
      error = String(thrown);
    }
    return { seen, picked, error };
  }, asBatches);
  await page.close();
  return result;
}

test.each([["in the page", false], ["as batches", true]] as const)("a prepared view shows the same %s", async (_, asBatches) => {
  expect(prepared).toContain('"prepared",form:');
  const [expected, actual] = await Promise.all([run(written, asBatches), run(prepared, asBatches)]);
  expect(actual).toEqual(expected);
  expect(actual.picked).toEqual([6]);
  expect((actual.seen[0] as string[])[0]).toContain('<li data-id="2"><i></i><em>even</em><s></s>');
});

test.each([["in the page", false], ["as batches", true]] as const)("a copy gets no text left over from the one before %s", async (_, asBatches) => {
  const page = await browser.newPage();
  await page.setContent(`<div id="app"></div>`);
  await page.addScriptTag({ content: prepared });
  const seen = await page.evaluate(asBatches => {
    const { startNotes } = globalThis as unknown as { startNotes(container: Element, asBatches: boolean): StartedNotes };
    const app = document.querySelector("#app")!;
    const { notes, applyUpdates } = startNotes(app, asBatches);
    let id = 0;
    // The first copy is built by itself. All later ones are cloned from the model, which keeps what was written last.
    return [["first", "second", null, "fourth", ""], [null, "sixth", false, "eighth", true]].map(next => {
      notes.set(next.map(note => ({ id: ++id, note })));
      applyUpdates();
      return [...app.querySelectorAll("span")].map(span => span.textContent);
    });
  }, asBatches);
  await page.close();
  expect(seen).toEqual([["first", "second", "", "fourth", ""], ["", "sixth", "", "eighth", ""]]);
});

/** Shows rows and selects and returns the HTML, the number of all nodes and what is selected. */
async function choices(script: string) {
  const page = await browser.newPage();
  await page.setContent(`<div id="app"></div>`);
  await page.addScriptTag({ content: script });
  const result = await page.evaluate(() => {
    const { startChoices } = globalThis as unknown as { startChoices: StartChoices };
    const app = document.querySelector("#app")!;
    startChoices(app);
    const walker = document.createTreeWalker(app);
    let nodes = 0;
    while (walker.nextNode() !== null) nodes++;
    const selected = [...app.querySelectorAll("select")].map(select => select.value);
    return { html: app.innerHTML, nodes, selected };
  });
  await page.close();
  return result;
}

test("a prepared view has no more nodes for conditional elements, and selects the same options", async () => {
  const [expected, actual] = await Promise.all([choices(written), choices(prepared)]);
  expect(expected.selected).toEqual(["b", "b", "b"]);
  expect(actual).toEqual(expected);
});
