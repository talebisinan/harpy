import { defineFeature, runOn } from "@harpy/harpy";
import { Books } from "./books.feature.tsx";

export const Pointer = runOn.page(
  defineFeature("pointer").state(0).action("move", "Move to the right", x => x + 1)
    .render(({ state, send }) => <button onClick={() => send("move")}>Move from {state()}</button>),
);

export const Late = runOn.page(
  defineFeature("late").route("/late").state(0).action("tick", "Count one up", count => count + 1)
    .render(({ state, send }) => <h1>Late <button onClick={() => send("tick")}>Tick {state()}</button></h1>),
);

export const Chart = runOn.page(
  defineFeature("chart").follow("books", Books).follow("pointer", Pointer)
    .render(({ books, pointer }) => <p>Chart: {books().length} books, pointer at {pointer()}</p>),
);

/** Its state cannot leave the page. */
export const Tool = runOn.page(defineFeature("tool").route("/tool-home").state({ size: 1, grow: () => 2 }).render(() => <h1>Tool</h1>));

/** The page never hears of it, because `main.ts` leaves it out. */
export const Lost = runOn.page(defineFeature("lost").state(0));
