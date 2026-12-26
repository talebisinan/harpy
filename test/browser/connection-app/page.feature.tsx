import { defineFeature, runOn } from "@harpy/harpy";
import { z } from "zod";
import { PORT } from "./address.ts";

export const OnPage = runOn.page(defineFeature("page")
  .state([] as readonly string[])
  .action("add", { description: "Add", inputSchema: z.string() }, (all, text) => [...all, text])
  .action("say", { description: "Say", inputSchema: z.string() })
  .webSocket(`ws://localhost:${PORT}/page`, (text, { send }) => send("add", text))
  .after("say", (text, { socket }) => socket.send(text))
  .render(({ state, send }) => <button onClick={() => send("say", "hello")}>{state().join(" ")}</button>));
