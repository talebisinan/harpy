import { defineFeature, runOn } from "@harpy/harpy";
import { Fragile, initial } from "./fragile.tsx";

export const FragilePage = runOn.page(defineFeature("fragile-page")
  .state(initial)
  .action("lose", "Lose the name", () => ({ name: null }))
  .render(Fragile));
