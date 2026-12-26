import { defineFeature, runOn } from "@harpy/harpy";

/** The browser does not know that nobody may vote, so it shows the vote until the server refuses it. */
export const Votes = runOn.both(
  defineFeature("votes")
    .state(0)
    .action("vote", { description: "Vote", authorize: () => false }, votes => votes + 1)
    .render(({ state, send }) => <button class="vote" onClick={() => send("vote")}>{state()} votes</button>),
);
