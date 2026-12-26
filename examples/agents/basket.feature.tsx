import { defineFeature, For, Refused } from "@harpy/harpy";
import { z } from "zod";
import { Orders } from "./orders.feature.tsx";

const Item = z.object({ id: z.string().min(1), name: z.string().min(1).max(50) });
type Item = z.infer<typeof Item>;

function addOnce(items: readonly Item[], item: Item): readonly Item[] {
  if (items.some(({ id }) => id === item.id)) throw new Refused(`The id ${item.id} is taken`);
  return [...items, item];
}

function requireItems(items: readonly Item[]): readonly Item[] {
  if (items.length === 0) throw new Refused("The basket is empty");
  return items;
}

/** Runs in the browser. People click, agents call the same messages. */
export const Basket = defineFeature("basket")
  .describe("The items this customer is about to order.")
  .state([] as readonly Item[])
  .read(items => items)
  .action("addItem", { description: "Add an item. Choose a new id", inputSchema: Item }, addOnce)
  .action("clear", "Remove every item", () => [])
  .action("order", { description: "Order everything in the basket", agents: "askFirst" }, requireItems)
  .after("order", async (_, { state, send }) => {
    const outcome = await send(Orders, "place", { names: state().map(({ name }) => name) });
    if (outcome.status !== "done") throw new Refused(outcome.reason);
    await send("clear");
  })
  .render(({ state, send }) => (
    <>
      <ul>
        <For each={state} key={item => item.id}>{item => <li>{() => item().name}</li>}</For>
      </ul>
      <button class="add" onClick={() => send("addItem", { id: crypto.randomUUID(), name: "Tea" })}>Add tea</button>
      <button class="order" onClick={() => send("order")}>Order</button>
    </>
  ));
