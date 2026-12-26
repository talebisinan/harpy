import { defineFeature, For, runOn } from "@harpy/harpy";
import { z } from "zod";
import { Log } from "./log.feature.tsx";

const Text = z.string();
const Order = z.object({ name: z.enum(["add", "clear", "wipe", "correct"]), text: Text.optional() });

/** Everybody has notes of their own. A program may ask for anything, and hears what became of it. */
export const Notes = runOn.both(
  defineFeature("notes")
    .state(async (user): Promise<readonly string[]> => [`Notes of ${user.id}`])
    .action("add", { description: "Add a note", inputSchema: Text }, (notes, text) => [...notes, text])
    .action("clear", { description: "Remove all notes", agents: "askFirst" }, () => [])
    .action("wipe", { description: "Remove all notes for good", agents: "never" }, () => [])
    .action("correct", { description: "Correct the notes", authorize: user => user?.id === "admin" }, () => ["Corrected"])
    .action("say", { description: "Tell the programs", inputSchema: Text })
    .acceptWebSocket("/notes-of-secret-path", {
      schema: Order,
      onOpen: ({ socket, state }) => socket.send({ hello: socket.user?.id, as: socket.url.searchParams.get("as"), notes: state().length }),
      onMessage: async ({ name, text }, { send, socket }) => {
        if (text === "log") return socket.send(await send(Log, "note", text));
        socket.send(await (name === "add" ? send(name, text ?? "") : send(name)));
      },
      onClose: ({ send }) => send("add", "A program left"),
    })
    .after("say", (text, { sockets }) => sockets.forEach(socket => socket.send(text)))
    .render(({ state, send }) => (
      <section>
        <ul><For each={state} key={note => note}>{note => <li>{note()}</li>}</For></ul>
        <button onClick={() => send("say", "hurry")}>Say</button>
      </section>
    )),
);
