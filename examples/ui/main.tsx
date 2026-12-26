import "@harpy/ui/page";
import { createState, effect, mount } from "@harpy/harpy";
import { Settings, type Look } from "./settings.tsx";

const look = createState<Look>("soft");
effect(() => document.documentElement.setAttribute("data-look", look()));
mount(() => <Settings look={look} />, document.querySelector("main")!);
