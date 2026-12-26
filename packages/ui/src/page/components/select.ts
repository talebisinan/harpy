import { collection, connect, machine } from "@zag-js/select";
import { select as definition } from "../../definitions.ts";
import type { PartContext, Props } from "../behavior.ts";
import { collectionFrom, listParts, type ListItem } from "../collections.ts";
import { defineHost } from "../host.ts";

/** The real select that a form submits and the browser fills in. It needs the same options as the list. */
function fillHiddenSelect({ api, element }: PartContext): Props {
  const items = api["collection"].items as ListItem[];
  const chosen = new Set(api["value"] as string[]);
  const wanted = [{ value: "", label: "", disabled: false }, ...items];
  const select = element as HTMLSelectElement;
  const isCurrent = select.options.length === wanted.length
    && wanted.every(({ value }, index) => select.options[index]!.value === value);
  if (!isCurrent) select.replaceChildren(...wanted.map(({ value, label }) => new Option(label, value)));
  for (const option of select.options) option.selected = chosen.has(option.value) || (chosen.size === 0 && option.value === "");
  const { value: _, ...props } = api["getHiddenSelectProps"]() as Props;
  return props;
}

defineHost({
  definition,
  machine,
  connect,
  inspect: collectionFrom(items => collection({ items })),
  parts: { ...listParts, hiddenSelect: fillHiddenSelect },
  text: { valueText: ({ api, item }) => api["valueAsString"] || ((item["placeholder"] as string | undefined) ?? "") },
});
