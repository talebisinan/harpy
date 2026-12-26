import { defineFeature, runOn } from "@harpy/harpy";
import { Crash, Item, items } from "./source.ts";

export const PageItems = runOn.page(defineFeature("page-items").route("/page-items").schema(Item).repository(items)
  .render(({ state }) => <h1>{state().length} items</h1>));
export const PageCrash = runOn.page(defineFeature("page-crash").route("/page-crash").render(() => <><h1>Half</h1><Crash /></>));
