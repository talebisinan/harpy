import { computed, createState, For, Show } from "@harpy/harpy";
import { ShoppingList } from "./shopping-list.ts";

export function ShoppingListView() {
  const list = createState(ShoppingList.of("Apples", "Bread", "Cheese"));
  const draft = createState("");
  const total = computed(() => list().totalQuantity);

  const add = () => {
    if (draft().trim() === "") return;
    list.update(current => current.add(draft().trim()));
    draft.set("");
  };

  return (
    <section class="shopping">
      <h2>Shopping list</h2>
      <input
        placeholder="Add an item"
        value={draft}
        onInput={event => draft.set(event.value ?? "")}
        onKeyDown={event => event.key === "Enter" && add()}
      />
      <button class="add" onClick={add}>Add</button>
      <button class="reverse" onClick={() => list.update(current => current.reverse())}>Reverse</button>
      <Show when={total} fallback={<p>Nothing to buy.</p>}>
        <p>Total: <span class="total">{total}</span></p>
      </Show>
      <ul>
        <For each={() => list().items} key={item => item.id}>
          {item => (
            <li data-id={() => item().id}>
              <span class="name">{() => item().name}</span> × <span class="quantity">{() => item().quantity}</span>
              <button class="more" onClick={() => list.update(current => current.increase(item().id))}>+</button>
              <button class="remove" onClick={() => list.update(current => current.remove(item().id))}>Remove</button>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
