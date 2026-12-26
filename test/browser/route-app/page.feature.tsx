import { defineFeature, runOn } from "@harpy/harpy";

/** Shows next to every page about tasks. */
export const List = runOn.page(defineFeature("list")
  .route("/tasks/:id?")
  .render(({ params }) => <p style="min-height: 400px">Chosen: {params().id ?? "none"}</p>));
