import { createState } from "@harpy/harpy";
import type { Item } from "./screen.tsx";

const named = (names: string): readonly Item[] =>
  names.split(" ").map((name, index) => ({ id: index, name, done: index === 1 }));

/** What the server holds. A test changes it between two visits. */
export const stock = createState(named("apple <img/src=x/onerror=alert(1)> cherry date elder"));
export const BACKGROUND_ITEMS = named("ant bee cat dog eel");
