import { createState, mount } from "@harpy/harpy";
import { Background } from "./background.feature.tsx";
import { Both } from "./both.feature.tsx";
import { Page } from "./page.feature.tsx";
import { initial, Parts, type Data } from "./parts.tsx";
import { Server } from "./server.feature.tsx";

mount(Background, "#background");
mount(Page, "#page");
mount(Server, "#server");
mount(Both, "#both");

/** The same without a feature. */
const state = createState(initial);
const changes = {
  lose: (data: Data) => ({ ...data, names: null }),
  restore: (data: Data) => ({ ...data, names: initial.names }),
  count: (data: Data) => ({ ...data, count: data.count + 1 }),
};
mount(() => <Parts state={state} send={name => state.update(changes[name])} />, "#plain");
