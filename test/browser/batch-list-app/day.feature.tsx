import { defineFeature, runOn } from "@harpy/harpy";
import { z } from "zod";

export const Day = runOn.server(
  defineFeature("day")
    .state(0)
    .action("show", { description: "Show a day", inputSchema: z.number() }, (_, day) => day)
    .render(({ state }) => <h1>{state}</h1>),
);
