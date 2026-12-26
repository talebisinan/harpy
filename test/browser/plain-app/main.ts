import { defineFeature, mount } from "@harpy/harpy";
import { Counter } from "./counter.tsx";

const app = "#app";
mount(Counter, app);

Object.assign(globalThis, { mountMisplaced: () => mount(defineFeature("misplaced"), app) });
