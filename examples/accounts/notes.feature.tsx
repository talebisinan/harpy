import { createState, defineFeature, For, runOn } from "@harpy/harpy";
import { Database } from "bun:sqlite";
import { z } from "zod";

const Note = z.object({ id: z.string().max(50), text: z.string().trim().min(1).max(200) });
type Note = z.infer<typeof Note>;

const db = new Database(":memory:");
db.run("CREATE TABLE note (id TEXT PRIMARY KEY, owner TEXT NOT NULL, text TEXT NOT NULL)");

/** Everyone who signed in has notes of their own. */
export const Notes = runOn.both(
  defineFeature("notes")
    .describe("The private notes of this user.")
    .state(async user => db.query<Note, [string]>("SELECT id, text FROM note WHERE owner = ?").all(user.id))
    .read(notes => notes)
    .action("add", { description: "Add a note", inputSchema: Note }, (notes: readonly Note[], note) => [...notes, note])
    .after("add", ({ id, text }, { sender }) => void db.run("INSERT INTO note VALUES (?, ?, ?)", [id, sender.user!.id, text]))
    .action("removeAll", { description: "Remove all notes", agents: "askFirst" }, () => [])
    .after("removeAll", (_, { sender }) => void db.run("DELETE FROM note WHERE owner = ?", [sender.user!.id]))
    .render(({ state, send }) => {
      const draft = createState("");
      return (
        <section>
          <h2>Your notes</h2>
          <ul>
            <For each={state} key={note => note.id}>{note => <li>{() => note().text}</li>}</For>
          </ul>
          <input value={draft} onInput={event => draft.set(event.value ?? "")} aria-label="New note" />
          <button
            onClick={() => {
              void send("add", { id: crypto.randomUUID(), text: draft() });
              draft.set("");
            }}
          >
            Add
          </button>
        </section>
      );
    }),
);
