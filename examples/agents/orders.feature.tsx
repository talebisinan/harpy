import { Database } from "bun:sqlite";
import { createState, defineFeature, For, Refused, runOn, type Sender } from "@harpy/harpy";
import { z } from "zod";

interface Order {
  readonly id: number;
  readonly items: string;
  readonly placedBy: string;
}

const db = new Database(":memory:");
db.run("CREATE TABLE placed_order (id INTEGER PRIMARY KEY, items TEXT NOT NULL, placed_by TEXT NOT NULL)");
const loadOrders = () =>
  db.query<Order, []>("SELECT id, items, placed_by AS placedBy FROM placed_order ORDER BY id").all();

/** Shared by every page and every agent. */
const orders = createState(loadOrders());

const nameOf = (sender: Sender) => (sender.kind === "agent" ? sender.name : "a person");
const NewOrder = z.object({ names: z.array(z.string().min(1).max(50)).min(1) });
const OrderId = z.object({ id: z.number().int() });

function remove(id: number): void {
  if (db.run("DELETE FROM placed_order WHERE id = ?", [id]).changes === 0) throw new Refused(`There is no order ${id}`);
  orders.set(loadOrders());
}

export const Orders = runOn.server(
  defineFeature("orders")
    .describe("Every order that was placed and not cancelled.")
    .read(() => orders())
    .action("place", { description: "Place an order for the named items", inputSchema: NewOrder })
    .after("place", ({ names }, { sender }) => {
      db.run("INSERT INTO placed_order (items, placed_by) VALUES (?, ?)", [names.join(", "), nameOf(sender)]);
      orders.set(loadOrders());
    })
    .action("cancel", { description: "Cancel an order", inputSchema: OrderId, agents: "askFirst" })
    .after("cancel", ({ id }) => remove(id))
    .action("refund", { description: "Refund an order", inputSchema: OrderId, agents: "never" })
    .after("refund", ({ id }) => remove(id))
    .render(({ send }) => (
      <ul>
        <For each={orders} key={order => order.id}>
          {order => (
            <li>
              <span class="order">{() => `${order().items}, by ${order().placedBy}`}</span>{" "}
              <button onClick={() => send("refund", { id: order().id })}>Refund</button>
            </li>
          )}
        </For>
      </ul>
    )),
);
