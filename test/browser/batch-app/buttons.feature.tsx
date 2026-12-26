import { createState, defineFeature, batch } from "@harpy/harpy";
import { BackgroundCount } from "./background-count.feature.tsx";
import { PageCount } from "./page-count.feature.tsx";
import { ServerCount } from "./server-count.feature.tsx";

export const Buttons = defineFeature("buttons")
  .render(({ send }) => {
    const clicks = createState(0);
    const addEverywhere = () => {
      clicks.set(clicks() + 1);
      send(PageCount, "add");
      send(BackgroundCount, "add");
      send(ServerCount, "add");
    };
    return (
      <>
        <output id="clicks">{clicks}</output>
        <button class="batched" onClick={() => batch(addEverywhere)}>In one batch</button>
        <button class="apart" onClick={addEverywhere}>Apart</button>
      </>
    );
  });
