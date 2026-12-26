import { defineFeature } from "@harpy/harpy";
import { z } from "zod";
import { Book } from "./book.ts";

export const Books = defineFeature("books")
  .state([{ id: "a", status: "running" }] as readonly Book[])
  .action("add", { description: "Add a book", inputSchema: Book }, (all, book) => [...all, book])
  .action("finish", { description: "Finish a book", inputSchema: z.string() }, (all, id) =>
    all.map(book => (book.id === id ? { ...book, status: "done" as const } : book)))
  .render(({ state, send }) => (
    <p>
      Own: {state().length}{" "}
      <button onClick={() => send("add", { id: crypto.randomUUID(), status: "running" })}>Add</button>
      <button onClick={() => send("finish", "a")}>Finish</button>
    </p>
  ));
