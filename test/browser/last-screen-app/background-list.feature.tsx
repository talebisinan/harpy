import { defineFeature } from "@harpy/harpy";
import { Screen } from "./screen.tsx";
import { BACKGROUND_ITEMS } from "./stock.ts";
import { z } from "zod";

export const BackgroundList = defineFeature("background-list")
  .state(BACKGROUND_ITEMS)
  .action("remove", { description: "Remove an item", inputSchema: z.number() }, (items, id) => items.filter(item => item.id !== id))
  .render(({ state, send }) => <Screen items={state} remove={id => void send("remove", id)} />);
