import { defineFeature } from "@harpy/harpy";
import { Background } from "./background.feature.tsx";
import { Page } from "./page.feature.tsx";

/** Shows the states of two other features, which have to be there again after every change of the code. */
export const Total = defineFeature("total")
  .follow("background", Background)
  .follow("page", Page)
  .render(({ background, page }) => <output>Total: {background() + page()}</output>);
