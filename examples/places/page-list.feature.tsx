import { defineFeature, runOn } from "@harpy/harpy";
import { ShoppingListView } from "../basics/shopping-list-view.tsx";

export const PageList = runOn.page(defineFeature("page-list").render(() => <ShoppingListView />));
