import { defineFeature, runOn } from "@harpy/harpy";
import { z } from "zod";
import { Counter } from "./counter.tsx";
import "./look.css";

export const Page = runOn.page(
  defineFeature("page")
    .state(0)
    .action("add", { description: "Add a number", inputSchema: z.number() }, (count, more) => count + more)
    .render(({ state, send }) => <Counter name="page" count={state} onAdd={() => send("add", 1)} />),
);
