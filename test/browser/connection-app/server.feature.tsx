import { defineFeature, runOn } from "@harpy/harpy";
import { z } from "zod";
import { PORT } from "./address.ts";

export const OnServer = runOn.server(defineFeature("server")
  .state([] as readonly string[])
  .action("add", { description: "Add", inputSchema: z.string() }, (all, text) => [...all, text])
  .action("say", { description: "Say", inputSchema: z.string() })
  .webSocket(`ws://localhost:${PORT}/server`, (text, { send }) => send("add", text))
  .after("say", (text, { socket }) => socket.send(text))
  .render(({ state, send }) => <button onClick={() => send("say", "hello")}>{state().join(" ")}</button>));
