import { createState, For, type Child, type Live } from "@harpy/harpy";
import { Tabs } from "@harpy/ui";

export interface Item { readonly id: number; readonly name: string; readonly done: boolean }

export function Screen({ items, remove }: { items: Live<readonly Item[]>; remove: (id: number) => void }): Child {
  const draft = createState("");
  const picked = createState("");
  return (
    <>
      <ul style="height: 60px; overflow: auto">
        <For each={items} key={item => item.id}>
          {item => (
            <li>
              <input type="checkbox" checked={item().done} />
              <b>{item().name}</b>
              <button onClick={() => remove(item().id)}>Remove</button>
            </li>
          )}
        </For>
      </ul>
      <input class="draft" onInput={event => draft.set(event.value!)} />
      <p class="heard">{draft}</p>
      <label><input type="checkbox" class="pick" onChange={event => picked.set(String(event.checked))} />Pick</label>
      <p class="picked">{picked}</p>
      <Tabs.Root value="a"><Tabs.List><Tabs.Trigger value="a">A</Tabs.Trigger><Tabs.Trigger value="b">B</Tabs.Trigger></Tabs.List></Tabs.Root>
    </>
  );
}
