import { createState, For, mount } from "@harpy/harpy";
import { applyUpdates } from "@harpy/reactive";

const text = createState("");
const items = createState<readonly number[]>([1, 2, 3, 4]);
const guarded = createState(true);
const log: string[] = [];

mount(
  () => (
    <main>
      <input id="upper" value={text} onInput={event => text.set(event.value!.toUpperCase())} />
      <For each={items} key={item => item}>{item => <p><input class="row" value={`item ${item()}`} /></p>}</For>
      <a href="#followed" preventdefault:click={guarded} onClick={() => log.push("link")}><b>Link</b></a>
      <div id="drop" preventdefault:dragover>Drop here</div>
      <textarea preventdefault:keydown="Enter Escape" onKeyDown={({ key, shiftKey }) => log.push(`${shiftKey ? "Shift " : ""}${key}`)} />
    </main>
  ),
  document.querySelector("#app")!,
);

const form = {
  log,
  text,
  setItems: (next: readonly number[]) => (items.set(next), applyUpdates()),
  setGuarded: (next: boolean) => (guarded.set(next), applyUpdates()),
};
export type Form = typeof form;
Object.assign(globalThis, { form });
