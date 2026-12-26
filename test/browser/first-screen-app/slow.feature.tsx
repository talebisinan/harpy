import { defineFeature, runOn } from "@harpy/harpy";

export const Slow = runOn.server(defineFeature("slow")
  .state(async () => (await new Promise(resolve => setTimeout(resolve, 1_500)), "Slow state"))
  .render(({ state }) => <i>{state}</i>));
