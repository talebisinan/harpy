import { defineFeature, runOn } from "@harpy/harpy";

export const Shared = runOn.both(defineFeature("shared").route("/shared").state("Shared")
  .render(({ state }) => <h1>{state}</h1>));
