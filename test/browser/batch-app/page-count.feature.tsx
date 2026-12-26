import { defineFeature, runOn } from "@harpy/harpy";

export const PageCount = runOn.page(defineFeature("page-count")
  .state(0)
  .action("add", "Add one", count => count + 1)
  .render(({ state }) => state));
