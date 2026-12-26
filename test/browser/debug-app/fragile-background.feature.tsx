import { defineFeature } from "@harpy/harpy";
import { Fragile, initial } from "./fragile.tsx";

export const FragileBackground = defineFeature("fragile-background")
  .state(initial)
  .action("lose", "Lose the name", () => ({ name: null }))
  .render(Fragile);
