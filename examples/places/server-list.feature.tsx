import { defineFeature, runOn } from "@harpy/harpy";
import { ShoppingListView } from "../basics/shopping-list-view.tsx";

export const ServerList = runOn.server(defineFeature("server-list").render(() => <ShoppingListView />));
