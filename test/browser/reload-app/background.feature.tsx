import { defineFeature, runOn } from "@harpy/harpy";
import { z } from "zod";
import { Counter } from "./counter.tsx";
import "./look.css";

export const Background = runOn.background(
  defineFeature("background")
    .state(0)
    .action("add", { description: "Add a number", inputSchema: z.number() }, (count, more) => count + more)
    .render(({ state, send }) => <Counter name="background" count={state} onAdd={() => send("add", 1)} />),
);
