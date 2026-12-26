import { defineFeature } from "@harpy/harpy";
import { Word, Words } from "../long-list-app/words.ts";
import { Board, LockedBoard } from "./both.feature.tsx";
import { Lost, Tool } from "./page.feature.tsx";
import { Vault } from "./server.feature.tsx";

/** Follows a feature that also runs on the server, from the background. */
export const Tally = defineFeature("tally").route("/tally").follow("board", Board).render(({ board }) => <h1>Tally of {board().length}</h1>);

export const PeekBoard = defineFeature("peek-board").route("/peek-board").follow("board", LockedBoard).render(({ board }) => <h1>{board()}</h1>);

/** The state of a server feature stays on the server. */
export const Wrong = defineFeature("wrong").route("/wrong").follow("vault", Vault).render(({ vault }) => <h1>{vault()}</h1>);

export const Lines = defineFeature("lines").schema(Word).repository(new Words(30));

export const LineCount = defineFeature("line-count").route("/lines").follow("lines", Lines).render(({ lines }) => <h1>{lines().length} lines</h1>);

export const UsesTool = defineFeature("uses-tool").route("/tool").follow("tool", Tool).render(({ tool }) => <h1>{tool().size}</h1>);

export const Seeker = defineFeature("seeker").route("/lost").follow("lost", Lost).render(({ lost }) => <h1>{lost()}</h1>);
