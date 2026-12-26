import { defineFeature, runOn } from "@harpy/harpy";
import { Crash, Item, items } from "./source.ts";

export const ServerItems = runOn.server(defineFeature("server-items").route("/server-items").schema(Item).repository(items)
  .render(({ state }) => <h1>{state().length} items</h1>));
export const ServerCrash = runOn.server(defineFeature("server-crash").route("/server-crash").render(() => <><h1>Half</h1><Crash /></>));
