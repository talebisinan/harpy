import { defineFeature, runOn } from "@harpy/harpy";

export const Counter = runOn.page(
  defineFeature("counter")
    .state({ count: 0, labels: { unit: "clicks" } })
    .action("increase", "Count one more", state => ({ ...state, count: state.count + 1 }))
    .action("break", "Fail")
    .after("break", () => {
      throw new Error("Broken on purpose");
    })
    .render(({ state, send }) => (
      <>
        <button class="increase" onClick={() => send("increase")}>{state().count}</button>
        <button class="break" onClick={() => send("break")}>Break</button>
      </>
    )),
);
