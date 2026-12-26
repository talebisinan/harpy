import type { Repository } from "@harpy/harpy";
import { z } from "zod";

export const Item = z.object({ id: z.string() });
type Item = z.infer<typeof Item>;

declare global {
  /** Where features on the server find the test's data. */
  var itemsOrigin: string;
}

/** Works only once the test says so. */
export const items: Repository<Item> = {
  async load() {
    const response = await fetch(new URL("/items", globalThis.location?.origin ?? itemsOrigin));
    if (!response.ok) throw new Error("There is no database");
    return response.json() as Promise<Item[]>;
  },
  save() {},
  delete() {},
};

export function Crash(): never {
  throw new Error("Crashed on purpose");
}
