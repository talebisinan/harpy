import { mount } from "@harpy/harpy";
import { BackgroundList } from "./background-list.feature.tsx";
import { Empty } from "./empty.feature.tsx";
import { ServerList } from "./server-list.feature.tsx";

const features = { background: BackgroundList, server: ServerList, empty: Empty };
const name = location.search.slice(1) as keyof typeof features;
mount(features[name], "#app", { showLastScreen: true });
