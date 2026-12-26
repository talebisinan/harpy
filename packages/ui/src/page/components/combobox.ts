import * as zag from "@zag-js/combobox";
import { combobox as definition } from "../../definitions.ts";
import type { BehaviorHost, PartContext } from "../behavior.ts";
import { collectionFrom, listParts, type ListItem } from "../collections.ts";
import { defineHost } from "../host.ts";

/** What the person has typed since the list opened. Choosing an option also changes the text but must not filter. */
const queries = new WeakMap<HTMLElement, string>();

const FILTERS: Record<string, (label: string, query: string) => boolean> = {
  contains: (label, query) => label.includes(query),
  startsWith: (label, query) => label.startsWith(query),
  none: () => true,
};

function matching({ element }: BehaviorHost, items: ListItem[], { filter = "contains" }: { filter?: string }): ListItem[] {
  const query = (queries.get(element) ?? "").trim().toLocaleLowerCase();
  const matches = FILTERS[filter] ?? FILTERS["contains"]!;
  return query === "" ? items : items.filter(({ label }) => matches(label.toLocaleLowerCase(), query));
}

const isListed = ({ api }: PartContext, value: unknown): boolean => api["collection"].has(value);

defineHost({
  definition,
  machine: zag.machine,
  connect: zag.connect,
  inspect: collectionFrom(items => zag.collection({ items }), matching),
  parts: {
    ...listParts,
    item: context => ({ ...listParts.item(context), hidden: !isListed(context, context.item["value"]) }),
    itemGroup: context => ({
      ...listParts.itemGroup(context),
      hidden: !context.host.partsNamed("item").some(element =>
        context.element.contains(element) && isListed(context, context.host.itemOf(element)["value"])),
    }),
    empty: ({ api }) => ({ role: "presentation", hidden: api["collection"].size > 0 }),
  },
  connected: ({ element }) => {
    element.addEventListener("inputvaluechange", event => {
      const { inputValue, reason } = (event as CustomEvent<zag.InputValueChangeDetails>).detail;
      queries.set(element, reason === "input-change" ? inputValue : "");
    });
    element.addEventListener("openchange", event => {
      if (!(event as CustomEvent<zag.OpenChangeDetails>).detail.open) queries.delete(element);
    });
  },
});
