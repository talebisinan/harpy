import { defineFeature, runOn } from "@harpy/harpy";

export const Pointer = runOn.page(
  defineFeature("pointer").state(0).action("move", "Move to the right", x => x + 1)
    .render(({ state, send }) => <button onClick={() => send("move")}>Move from {state()}</button>),
);
