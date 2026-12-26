import { expect, test } from "bun:test";
import { readPatches, type PatchHandler } from "@harpy/protocol";
import { applyUpdates, createState, onCleanup } from "@harpy/reactive";
import { VirtualList, render, type Child } from "../src/index.ts";

/** Renders without any DOM and collects the names of the patches and the texts written. */
function renderPatches(create: () => Child) {
  let calls: [string, ...unknown[]][] = [];
  const handler = new Proxy({} as PatchHandler, {
    get: (_, name) => (...args: unknown[]) => calls.push([String(name), ...args]),
  });
  const view = render(create, batch => readPatches(batch, handler));
  const take = () => {
    applyUpdates();
    const taken = calls;
    calls = [];
    return {
      names: taken.map(([name]) => name),
      texts: taken.filter(([name]) => name === "setText").map(call => call[2]),
    };
  };
  return { view, take };
}

const numbers = (count: number, from = 0) => Array.from({ length: count }, (_, i) => from + i);

async function settle(take: () => { texts: unknown[] }): Promise<unknown[]> {
  const texts: unknown[] = [];
  for (let quiet = 0; quiet < 5; ) {
    await Bun.sleep(20);
    const next = take().texts;
    texts.push(...next);
    quiet = next.length === 0 ? quiet + 1 : 0;
  }
  return texts;
}

test("new data goes into the rows that are there", async () => {
  const items = createState(numbers(10));
  const { take } = renderPatches(() => <VirtualList each={items}>{n => <p>{n}</p>}</VirtualList>);
  take();
  items.set(numbers(10, 100));
  const { names, texts } = take();
  expect(new Set(names)).toEqual(new Set(["setText"]));
  expect(texts).toEqual(numbers(10, 100).map(String));
});

test("the start is written at once and the rest later, each row once", async () => {
  const items = createState(numbers(1000));
  const { take } = renderPatches(() => <VirtualList each={items}>{n => <p>{n}</p>}</VirtualList>);
  expect(take().texts).toEqual(numbers(100).map(String));
  expect(await settle(take)).toEqual(numbers(900, 100).map(String));
});

test("newer data replaces older data that was still on its way", async () => {
  const items = createState(numbers(1000));
  const { take } = renderPatches(() => <VirtualList each={items}>{n => <p>{n}</p>}</VirtualList>);
  take();
  items.set(numbers(1000, 5000));
  items.set(numbers(1000, 9000));
  const texts = [...take().texts, ...(await settle(take))];
  expect(texts).toEqual(numbers(1000, 9000).map(String));
});

test("rows that are gone are cleaned up, also while others are on their way", async () => {
  const items = createState(numbers(1000));
  let rows = 0;
  const Row = ({ n }: { n: () => number }) => {
    rows++;
    onCleanup(() => rows--);
    return <p>{n}</p>;
  };
  const { view, take } = renderPatches(() => <VirtualList each={items}>{n => <Row n={n} />}</VirtualList>);
  take();
  items.set(numbers(30));
  take();
  expect(rows).toBe(30);
  items.set(numbers(1000));
  take();
  view.dispose();
  expect(rows).toBe(0);
  expect(await settle(take)).toEqual([]);
});

test("a list inside tbody says where to put it instead", () => {
  expect(() => render(() => <table><tbody><VirtualList each={[1]}>{n => <tr><td>{n}</td></tr>}</VirtualList></tbody></table>, () => {}))
    .toThrow("directly inside <table>");
});
