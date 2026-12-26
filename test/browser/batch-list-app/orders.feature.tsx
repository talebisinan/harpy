import { defineFeature, VirtualList } from "@harpy/harpy";
import { z } from "zod";

const COUNT = 20_000;
const ordersOf = (day: number) => Array.from({ length: COUNT }, (_, i) => `day ${day} order ${i}`);

export const Orders = defineFeature("orders")
  .state(ordersOf(0))
  .action("show", { description: "Show the orders of a day", inputSchema: z.number() }, (_, day) => ordersOf(day))
  .render(({ state }) => <VirtualList each={state}>{order => <p class="order">{order}</p>}</VirtualList>);
