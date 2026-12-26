import { defineFeature } from "@harpy/harpy";

export const ChainedCount = defineFeature("chained-count")
  .state(0)
  .action("add", "Add one", count => count + 1)
  .render(({ state }) => state);
