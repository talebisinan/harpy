import { defineFeature, runOn } from "@harpy/harpy";
import { Fragile, initial } from "./fragile.tsx";

export const FragileServer = runOn.server(defineFeature("fragile-server")
  .state(initial)
  .action("lose", "Lose the name", () => ({ name: null }))
  .render(Fragile));
