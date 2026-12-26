import { defineFeature, runOn, Show, VirtualList } from "@harpy/harpy";
import { orders, payAll } from "./order-repository.ts";
import { OrderForm, OrderRow } from "./order-views.tsx";
import { Order, OrderQuery } from "./order.ts";

/** A million orders, of which only the ones on screen are in memory. */
export const Orders = runOn.server(
  defineFeature("orders")
    .route("/")
    .describe("All orders of the shop.")
    .schema(Order)
    .repository(orders)
    .title(({ state }) => `${state().length} orders`)
    .read({ inputSchema: OrderQuery })
    .action("payAll", "Mark every order as paid")
    .after("payAll", payAll)
    .render(({ state, send, url, navigate }) => {
      const search = () => url().searchParams.get("search") ?? "";
      const found = () => state({ search: search() });
      return (
        <section>
          <OrderForm
            onAdd={async fields => {
              const outcome = await send("add", fields);
              return outcome.status === "done" ? "" : outcome.reason;
            }}
          />
          <input
            type="search" aria-label="Search" value={search()}
            onInput={({ value }) => navigate(`?search=${encodeURIComponent(value ?? "")}`, { history: "replace" })}
          />
          <button onClick={() => send("payAll")}>Pay all</button>
          <p id="count">{found().length.toLocaleString("en")} orders</p>
          <Show when={found().length > 0} fallback={<p>Nobody by that name</p>}>
            <VirtualList each={found()}>
              {order => (
                <OrderRow
                  order={order}
                  onPaid={paid => send("update", { id: order().id, paid })}
                  onRemove={() => send("remove", { id: order().id })}
                />
              )}
            </VirtualList>
          </Show>
        </section>
      );
    }),
);
