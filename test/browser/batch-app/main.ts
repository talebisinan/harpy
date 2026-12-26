import { mount, send, batch } from "@harpy/harpy";
import { BackgroundCount } from "./background-count.feature.tsx";
import { Buttons } from "./buttons.feature.tsx";
import { ChainedCount } from "./chained-count.feature.tsx";
import { PageCount } from "./page-count.feature.tsx";
import { ServerCount } from "./server-count.feature.tsx";

const at = (id: string) => document.querySelector(`#${id}`)!;

mount(Buttons, at("buttons"));
mount(PageCount, at("page"));
mount(BackgroundCount, at("background"));
mount(ServerCount, at("server"));
mount(ChainedCount, at("chained"));

Object.assign(globalThis, {
  addFromPage: () =>
    batch(() => {
      send(PageCount, "add");
      send(BackgroundCount, "add");
      send(ServerCount, "add");
    }),
});
