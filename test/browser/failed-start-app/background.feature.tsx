import { defineFeature } from "@harpy/harpy";
import { Crash, Item, items } from "./source.ts";

export const BackgroundItems = defineFeature("background-items").route("/background-items").schema(Item).repository(items)
  .render(({ state }) => <h1>{state().length} items</h1>);
export const BackgroundCrash = defineFeature("background-crash").route("/background-crash").render(() => <><h1>Half</h1><Crash /></>);
