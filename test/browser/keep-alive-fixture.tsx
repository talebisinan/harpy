import { createState, For, mount, Show, VirtualList } from "@harpy/harpy";
import { render } from "@harpy/jsx";
import { DomApplier } from "@harpy/dom";
import { applyUpdates } from "@harpy/reactive";

const open = createState(true);
const innerOpen = createState(true);
const items = createState<readonly string[]>(["a", "b", "c", "d"]);
const person = createState("Ada");
const many = Array.from({ length: 2_000 }, (_, i) => `number ${i}`);
let created = 0;

function Counter({ label }: { label: string }) {
  created++;
  const count = createState(0);
  return <button class={`count-${label}`} onClick={() => count.update(n => n + 1)}>{count}</button>;
}

function Row({ item }: { item: string }) {
  const isOpen = createState(false);
  return (
    <li class={`row-${item}`}>
      <button class="toggle" onClick={() => isOpen.update(value => !value)}>{item}</button>
      <input class="note" />
      {() => (isOpen() ? <em><Counter label={`in-${item}`} /></em> : null)}
    </li>
  );
}

function Screen() {
  return (
    <section>
      <Counter label="top" />
      <div class="scroll" style="height: 50px; overflow: auto">
        <ul><For each={items} key={item => item}>{item => <Row item={item()} />}</For></ul>
      </div>
      <input class="named" value={person} />
      <input type="checkbox" class="box" />
      <select class="choice"><option>one</option><option>two</option></select>
      <Show when={innerOpen} keepAlive fallback="closed"><textarea class="inner" /></Show>
      <div class="many" style="height: 100px; overflow: auto"><VirtualList each={many}>{each => <p style="margin: 0; height: 20px">{each}</p>}</VirtualList></div>
    </section>
  );
}

const App = () => (
  <main>
    <Show when={open} keepAlive fallback={<i>Hidden</i>}><Screen /></Show>
    <Show when={open}><Counter label="plain" /></Show>
  </main>
);

const container = document.querySelector("#app")!;
if ((globalThis as { inBatches?: boolean }).inBatches) {
  // As for a feature that runs off the page.
  const applier = new DomApplier(container, message => (view.dispatch(message), applyUpdates()));
  const view = render(() => <App />, batch => applier.apply(batch, Infinity));
  applyUpdates();
} else mount(() => <App />, container);

const screen = {
  created: () => created,
  setOpen: (next: boolean) => (open.set(next), applyUpdates()),
  setInnerOpen: (next: boolean) => (innerOpen.set(next), applyUpdates()),
  setItems: (next: readonly string[]) => (items.set(next), applyUpdates()),
  setName: (next: string) => (person.set(next), applyUpdates()),
};
export type Screen = typeof screen;
Object.assign(globalThis, { screen_: screen });
