import { defineFeature, runOn } from "@harpy/harpy";

export const Mine = runOn.both(defineFeature("mine")
  .state(user => Promise.resolve(`Notes of ${user.id}`))
  .render(({ state }) => <b>{state}</b>));
