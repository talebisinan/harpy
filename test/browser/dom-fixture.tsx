import { createState, For, mount, Show } from "@harpy/harpy";
import { applyUpdates } from "@harpy/reactive";

/** Everything a test needs to drive one view by hand. */
function mountCases(container: Element) {
  const log: string[] = [];
  const items = createState<readonly number[]>([1, 2, 3]);
  const open = createState<number | null>(null);
  const disabled = createState(false);
  const unmount = mount(
    () => (
      <section onClick={() => log.push("section")}>
        <For each={items} key={n => n}>
          {n => (
            <article data-key={n} onClick={() => log.push(`article ${n()}`)}>
              {() => (open.is(n()) ? [<i>open</i>, <i>wide</i>] : "closed")}
              <b class="after">{() => `after ${n()}`}</b>
              <Show when={() => open.is(n())}><u>shown</u></Show>
              <button disabled={disabled} onClick={() => log.push(`button ${n()}`)}><span>go</span></button>
              <input value={`text ${n()}`} onFocus={() => log.push(`focus ${n()}`)} onInput={e => log.push(`input ${e.value}`)} />
              <ul><For each={[1, 2]} key={m => m}>{m => <li onClick={() => log.push(`li ${n()}.${m()}`)}>{m}</li>}</For></ul>
              <select value="b"><option value="a">A</option><option value="b">B</option></select>
              <em>last</em>
            </article>
          )}
        </For>
        <p>{() => items().length}</p>
      </section>
    ),
    container,
  );
  return { log, items, open, disabled, unmount, applyUpdates };
}

export type Cases = ReturnType<typeof mountCases>;

Object.assign(globalThis, { mountCases, mount });
