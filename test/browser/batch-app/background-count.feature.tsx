import { defineFeature } from "@harpy/harpy";

export const BackgroundCount = defineFeature("background-count")
  .state(0)
  .action("add", "Add one", count => count + 1)
  .render(({ state }) => state);
