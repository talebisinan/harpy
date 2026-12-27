import { expect, test } from "bun:test";
import { readPatches, type PatchBatch, type PatchHandler } from "@harpy/protocol";
import { applyUpdates, createState, onCleanup } from "@harpy/reactive";
import { For, render, Show, VirtualList, type Child } from "../src/index.ts";
import { jsx } from "../src/jsx-runtime.ts";

/** Renders without any DOM and returns the patches of each later update by name. */
function renderPatches(create: () => Child) {
  const calls: unknown[][] = [];
  const handler = new Proxy({} as PatchHandler, {
    get: (_, name) => (...args: unknown[]) => calls.push([name, ...args]),
  });
  let commits = 0;
  const view = render(create, (batch: PatchBatch) => {
    commits++;
    readPatches(batch, handler);
  });
  const patchesOf = (change: () => void) => {
    applyUpdates();
    calls.length = 0;
    commits = 0;
    change();
    applyUpdates();
    return { calls: [...calls], commits };
  };
  return { view, patchesOf, initial: (applyUpdates(), [...calls]) };
}

test("a changed value produces exactly one patch", () => {
  let runs = 0;
  const count = createState(0);
  const Counter = () => (runs++, <p class="fixed">Count: {count}</p>);
  const { patchesOf } = renderPatches(() => <Counter />);
  const { calls } = patchesOf(() => count.set(1));
  expect(calls).toEqual([["setText", expect.any(Number), "1"]]);
  expect(runs).toBe(1);
});

test("several changes in one turn arrive as one commit", () => {
  const a = createState(0);
  const b = createState("x");
  const { patchesOf } = renderPatches(() => <p title={b}>{a}</p>);
  const { calls, commits } = patchesOf(() => {
    a.set(1);
    b.set("y");
    a.set(2);
  });
  expect(commits).toBe(1);
  expect(calls).toHaveLength(2);
});

test("moving one row to the front inserts one node", () => {
  const items = createState([1, 2, 3, 4, 5]);
  const { patchesOf } = renderPatches(() => (
    <ul><For each={items} key={n => n}>{n => <li>{n}</li>}</For></ul>
  ));
  const { calls } = patchesOf(() => items.set([5, 1, 2, 3, 4]));
  expect(calls.map(([name]) => name)).toEqual(["insert"]);
});

test("a new value for the same key updates the row in place", () => {
  const items = createState([{ id: 1, name: "a" }, { id: 2, name: "b" }]);
  const { patchesOf } = renderPatches(() => (
    <For each={items} key={item => item.id}>{item => <li>{() => item().name}</li>}</For>
  ));
  const { calls } = patchesOf(() => items.set([{ id: 1, name: "a" }, { id: 2, name: "B" }]));
  expect(calls).toEqual([["setText", expect.any(Number), "B"]]);
});

test("Show keeps its content while the condition stays true", () => {
  const count = createState(1);
  const { patchesOf } = renderPatches(() => <Show when={count} fallback="none"><b>some</b></Show>);
  expect(patchesOf(() => count.set(2)).calls).toEqual([]);
  expect(patchesOf(() => count.set(0)).calls.map(([name]) => name)).toEqual(["remove", "setText"]);
});

test("removed rows run their cleanup and ignore late events", () => {
  const log: string[] = [];
  const items = createState(["a", "b"]);
  const Row = ({ name }: { name: string }) => {
    onCleanup(() => log.push(`cleanup ${name}`));
    return <button onClick={() => log.push(`click ${name}`)}>{name}</button>;
  };
  const { view, initial, patchesOf } = renderPatches(() => (
    <For each={items} key={name => name}>{name => <Row name={name()} />}</For>
  ));
  const buttons = initial.filter(([name]) => name === "createCopy").map(([, id]) => id as number);
  patchesOf(() => items.set(["b"]));
  for (const node of buttons) view.dispatch({ node, event: { type: "click" }, number: 1 });
  expect(log).toEqual(["cleanup a", "click b"]);
});

test("mistakes give clear errors", () => {
  expect(() => renderPatches(() => <For each={[1, 1]} key={n => n}>{n => <i>{n}</i>}</For>)).toThrow("unique key");
  expect(() => renderPatches(() => ({ a: 1 }) as unknown as Child)).toThrow("Objects cannot be rendered");
  expect(() => renderPatches(() => <a {...{ onclick: "alert(1)" }}>x</a>)).toThrow("must be a function");
});

test("prop: sets a property instead of an attribute", () => {
  const value = createState("a");
  const { patchesOf, initial } = renderPatches(() => <div prop:selection={value} />);
  expect(initial).toContainEqual(["setProperty", expect.any(Number), "selection", "a"]);
  expect(patchesOf(() => value.set("b")).calls).toEqual([["setProperty", expect.any(Number), "selection", "b"]]);
});

test("rows that differ only in values share one template", () => {
  const rows = Array.from({ length: 50 }, (_, id) => ({ id, name: `row ${id}` }));
  const { initial } = renderPatches(() => (
    <ul>
      <For each={rows} key={row => row.id}>
        {row => <li class="row" title={row().name}><b>{row().id}</b> {() => row().name}</li>}
      </For>
    </ul>
  ));
  const count = (name: string) => initial.filter(call => call[0] === name).length;
  expect(count("createCopy")).toBe(51);
  // The list, the first row, and a second try that knows which values vary.
  expect(count("defineTemplate")).toBe(3);
});

test("templates of rows that never look alike are dropped again", () => {
  const tags = Array.from({ length: 100 }, (_, i) => `x${i}`);
  const { initial } = renderPatches(() => (
    <For each={tags} key={tag => tag}>{tag => jsx(tag(), { children: "text" })}</For>
  ));
  const count = (name: string) => initial.filter(call => call[0] === name).length;
  expect(count("defineTemplate") - count("dropTemplate")).toBeLessThanOrEqual(16);
});

test("emptying a list that fills its parent takes one patch", () => {
  const items = createState([1, 2, 3]);
  const { patchesOf } = renderPatches(() => (
    <ul><For each={items} key={n => n}>{n => <li>{n}</li>}</For></ul>
  ));
  expect(patchesOf(() => items.set([])).calls.map(([name]) => name)).toEqual(["removeAll"]);
});

test("the row that an emptied list keeps does not keep the rows of the lists inside it", async () => {
  const made: WeakRef<object>[] = [];
  /** Items that nothing but the rows of a list inside holds. */
  const fresh = () => Array.from({ length: 100 }, (_, id) => {
    const item = { id };
    made.push(new WeakRef(item));
    return item;
  });
  const Inner = () => <For each={fresh} key={item => item.id}>{item => <li>{() => item().id}</li>}</For>;
  const items = createState([1]);
  const { view, patchesOf } = renderPatches(() => (
    <div>
      <For each={items} key={n => n}>
        {() => (
          <section>
            <ul><Inner /></ul>
            <Show when={true}><Inner /></Show>
            <ol><VirtualList each={fresh}>{item => <li>{() => item().id}</li>}</VirtualList></ol>
          </section>
        )}
      </For>
    </div>
  ));
  expect(made).toHaveLength(300);
  patchesOf(() => items.set([]));
  await Bun.sleep(0);
  Bun.gc(true);
  expect(made.filter(ref => ref.deref() !== undefined).length).toBeLessThan(10);
  view.dispose();
});

test("an emptied list removes all nodes of rows that are lists themselves", () => {
  const items = createState([1, 2]);
  const { patchesOf } = renderPatches(() => (
    <ul><For each={items} key={n => n}>{n => <For each={[n(), n() + 10]} key={m => m}>{m => <li>{m}</li>}</For>}</For></ul>
  ));
  const { calls } = patchesOf(() => items.set([]));
  // Two items and the marker at the end of each inner list.
  expect(calls.find(([name]) => name === "removeAll")?.[2]).toHaveLength(6);
});
