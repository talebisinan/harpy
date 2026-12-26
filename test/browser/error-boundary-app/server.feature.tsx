import { defineFeature, runOn } from "@harpy/harpy";
import { initial, Parts } from "./parts.tsx";

export const Server = runOn.server(defineFeature("server")
  .state(initial)
  .action("lose", "Lose the names", state => ({ ...state, names: null }))
  .action("restore", "Bring the names back", state => ({ ...state, names: initial.names }))
  .action("count", "Count one more", state => ({ ...state, count: state.count + 1 }))
  .render(Parts));
