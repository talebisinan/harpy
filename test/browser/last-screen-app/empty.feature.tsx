import { defineFeature, runOn } from "@harpy/harpy";
import { stock } from "./stock.ts";

export const Empty = runOn.server(defineFeature("empty")
  .authorize(() => true)
  .render(() => (stock().length > 0 ? <i>Not empty</i> : null)));
