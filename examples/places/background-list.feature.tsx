import { defineFeature } from "@harpy/harpy";
import { ShoppingListView } from "../basics/shopping-list-view.tsx";

export const BackgroundList = defineFeature("background-list").render(() => <ShoppingListView />);
