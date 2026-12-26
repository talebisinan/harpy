import { defineFeature, runOn, Show } from "@harpy/harpy";
import { orders } from "./order-repository.ts";
import { Order } from "./order.ts";

/** The page of a single order. It uses the same repository as the list, so both show the same data. */
export const OrderPage = runOn.server(
  defineFeature("order")
    .route("/orders/:id")
    .schema(Order)
    .repository(orders)
    .render(({ state, params }) => {
      const order = () => state().get(Number(params().id));
      return (
        <article>
          <Show when={order()} fallback={<h1>There is no such order</h1>}>
            <h1>{order()?.customer}</h1>
            <p>{order()?.paid ? "Paid" : "Not paid"}: {order()?.total}</p>
          </Show>
          <a href={`/orders/${Number(params().id) + 1}`}>Next</a> <a href="/">All orders</a>
        </article>
      );
    }),
);
