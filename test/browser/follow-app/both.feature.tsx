import { defineFeature, runOn } from "@harpy/harpy";
import { z } from "zod";

export const Board = runOn.both(
  defineFeature("board").state(["first"] as readonly string[])
    .action("add", { description: "Add a note", inputSchema: z.string() }, (notes, note) => [...notes, note]),
);

export const Summary = runOn.both(
  defineFeature("summary").route("/summary").follow("board", Board)
    .render(({ board, send }) => <h1>Board has {board().length} <button onClick={() => send(Board, "add", "more")}>Note</button></h1>),
);

export const LockedBoard = runOn.both(defineFeature("locked-board").authorize(() => false).state("secret"));
