import { defineFeature, runOn } from "@harpy/harpy";
import { z } from "zod";
import { Word, Words } from "../long-list-app/words.ts";
import { Books } from "./books.feature.tsx";

export const Vault = runOn.server(
  defineFeature("vault").state("gold").action("fill", { description: "Put something else in", inputSchema: z.string() }, (_, content) => content),
);

export const Guard = runOn.server(
  defineFeature("guard").route("/guard").follow("vault", Vault)
    .title(({ vault }) => `Guarding ${vault()}`)
    .render(({ vault, send }) => <h1>Guard sees {vault()} <button onClick={() => send(Vault, "fill", "silver")}>Swap</button></h1>),
);

export const Locked = runOn.server(defineFeature("locked").authorize(() => false).state("secret"));

export const Peek = runOn.server(defineFeature("peek").route("/peek").follow("locked", Locked).render(({ locked }) => <h1>{locked()}</h1>));

/** A long list, of which only some pages are in memory. */
export const Orders = runOn.server(defineFeature("orders").schema(Word).repository(new Words(250)));

export const OrderCount = runOn.server(
  defineFeature("order-count").route("/orders").follow("orders", Orders)
    .render(({ orders }) => <h1>{orders({ search: "word 1" }).length} of {orders().length} orders</h1>),
);

/** The server cannot know a state that only a browser has. */
export const Stranded = runOn.server(
  defineFeature("stranded").route("/stranded").follow("books", Books).render(({ books }) => <h1>{books().length}</h1>),
);
