import { defineFeature, runOn } from "@harpy/harpy";
import { Crash, Item, items } from "./source.ts";

export const BothItems = runOn.both(defineFeature("both-items").route("/both-items").schema(Item).repository(items)
  .render(({ state }) => <h1>{state().length} items</h1>));
export const BothCrash = runOn.both(defineFeature("both-crash").route("/both-crash").render(() => <><h1>Half</h1><Crash /></>));
