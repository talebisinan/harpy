import { defineFeature } from "@harpy/harpy";
import { z } from "zod";

/** Asks the server that hosts the app, as a feature in the background does for its data. */
export const Count = defineFeature("count")
  .state({ count: 0, greeting: "" })
  .action("add", "Count one up", state => ({ ...state, count: state.count + 1 }))
  .action("greeted", { description: "Show what the server said", inputSchema: z.string() }, (state, greeting) => ({ ...state, greeting }))
  .after("add", async (_, { send }) => {
    const answer = await fetch("/api/hello");
    await send("greeted", await answer.text());
  })
  .render(({ state, send }) => <p><button onClick={() => send("add")}>Count {state().count}</button> <output>{state().greeting}</output></p>);

export const Home = defineFeature("home").route("/").follow("count", Count)
  .render(({ count }) => <h1>Home after {count().count}</h1>);

export const About = defineFeature("about").route("/about").render(() => <h1>About</h1>);
