import { defineFeature, runOn } from "@harpy/harpy";
import { Screen } from "./screen.tsx";
import { stock } from "./stock.ts";
import { z } from "zod";

export const ServerList = runOn.server(defineFeature("server-list")
  .authorize(() => true)
  .action("remove", { description: "Remove an item", inputSchema: z.number() })
  .after("remove", id => stock.update(items => items.filter(item => item.id !== id)))
  .render(({ send }) => <Screen items={stock} remove={id => void send("remove", id)} />));
