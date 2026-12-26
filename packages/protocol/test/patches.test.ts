import { expect, test } from "bun:test";
import { NO_NODE, nodeIn, PatchWriter, readPatches, ROOT_NODE, type PatchHandler, type TemplateElement } from "../src/index.ts";

function record(calls: unknown[][]): PatchHandler {
  return new Proxy({} as PatchHandler, {
    get: (_, name) => (...args: unknown[]) => calls.push([name, ...args]),
  });
}

const ROW: TemplateElement = {
  tag: "li",
  namespace: "html",
  slot: 0,
  attributes: [["class", "row"], ["title", ""]],
  events: [],
  children: [
    { text: " ", slot: 1 },
    { text: "fixed", slot: null },
    { tag: "svg", namespace: "svg", slot: 2, attributes: [], events: ["click", "focus"], children: [] },
  ],
};

test("every patch survives writing and reading", () => {
  const expected: [keyof PatchHandler, ...unknown[]][] = [
    ["defineTemplate", 7, ROW],
    ["createCopy", nodeIn(2), 7],
    ["createText", nodeIn(3), "héllo 👋"],
    ["createText", nodeIn(4), ""],
    ["insert", ROOT_NODE, nodeIn(2), NO_NODE],
    ["insert", nodeIn(2, 3), nodeIn(3), nodeIn(2, 4)],
    ["keepSlots", nodeIn(2)],
    ["setText", nodeIn(2, 1), "bye"],
    ["setAttribute", nodeIn(2), "class", "a b"],
    ["removeAttribute", nodeIn(2), "class"],
    ["setProperty", nodeIn(2), "value", "x"],
    ["setProperty", nodeIn(2), "checked", true],
    ["setProperty", nodeIn(2), "checked", false],
    ["remove", nodeIn(4)],
    ["removeAll", nodeIn(2, 3), [nodeIn(3), nodeIn(400_000_000, 511)]],
    ["dropTemplate", 7],
  ];
  const writer = new PatchWriter();
  for (const [name, ...args] of expected) (writer[name] as (...args: unknown[]) => void)(...args);

  const calls: unknown[][] = [];
  readPatches(writer.take(), record(calls));
  expect(calls).toEqual(expected);
  expect(writer.isEmpty).toBe(true);
});

test("the buffer grows with large batches", () => {
  const writer = new PatchWriter();
  for (let block = 2; block < 5000; block++) writer.createText(nodeIn(block), `text ${block}`);
  const calls: unknown[][] = [];
  readPatches(writer.take(), record(calls));
  expect(calls.length).toBe(4998);
  expect(calls.at(-1)).toEqual(["createText", nodeIn(4999), "text 4999"]);
});
