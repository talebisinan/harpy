import { mount } from "@harpy/harpy";
import { Counter } from "./counter.tsx";
import { ShoppingListView } from "./shopping-list-view.tsx";

mount(
  () => (
    <>
      <Counter />
      <ShoppingListView />
    </>
  ),
  document.querySelector("#app")!,
);
