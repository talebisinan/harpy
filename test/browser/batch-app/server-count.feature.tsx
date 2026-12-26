import { defineFeature, runOn } from "@harpy/harpy";
import { ChainedCount } from "./chained-count.feature.tsx";

/** Passes every message on, so a group has to wait for a feature that its sender does not know about. */
export const ServerCount = runOn.server(
  defineFeature("server-count")
    .state(0)
    .action("add", "Add one", count => count + 1)
    .after("add", (_, { send }) => void send(ChainedCount, "add"))
    .render(({ state }) => state),
);
