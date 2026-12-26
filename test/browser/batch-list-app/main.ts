import { batch, mount, send } from "@harpy/harpy";
import { Day } from "./day.feature.tsx";
import { Orders } from "./orders.feature.tsx";

mount(Day, "#day");
mount(Orders, "#orders");

Object.assign(globalThis, {
  showDay: (day: number) =>
    batch(() => {
      send(Day, "show", day);
      send(Orders, "show", day);
    }),
});
