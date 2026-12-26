import { mount, send } from "@harpy/harpy";
import { TableOnPage } from "./table-page.feature.tsx";
import { VirtualInBackground } from "./virtual-background.feature.tsx";
import { VirtualOnPage } from "./virtual-page.feature.tsx";
import { ForInBackground } from "./for-background.feature.tsx";
import { ForOnPage } from "./for-page.feature.tsx";

const boards = { "virtual-background": VirtualInBackground, "for-background": ForInBackground, "virtual-page": VirtualOnPage, "for-page": ForOnPage, "table-page": TableOnPage };
const board = boards[location.hash.slice(1) as keyof typeof boards] ?? VirtualInBackground;

mount(board, "#app");
Object.assign(globalThis, { prepare: (count: number, seed: number) => send(board, "prepare", { count, seed }) });
