import { collection, connect, machine } from "@zag-js/select";
import { select as definition } from "../../definitions.ts";
import type { PartContext, Props } from "../behavior.ts";
import { collectionFrom, listParts, type ListItem } from "../collections.ts";
import { choose, fillSelect, needsValue } from "../form.ts";
import { defineHost } from "../host.ts";

/** What each real select was filled with. Comparing it with every option of a long list takes too long for every key press. */
const filled = new WeakMap<HTMLSelectElement, { items: ListItem[]; list: string; chosen: string; options: Map<string, HTMLOptionElement> }>();
/** The machine, a person or the browser may have chosen something else in it since. */
const holds = ({ selectedOptions }: HTMLSelectElement, chosen: ReadonlySet<string>): boolean =>
  selectedOptions.length === chosen.size && [...selectedOptions].every(({ value }) => chosen.has(value));

/** The real select that a form submits and the browser fills in. It needs the same options as the list. */
function fillHiddenSelect({ api, element, host }: PartContext): Props {
  const items = api["collection"].items as ListItem[];
  const chosen = new Set(api["value"] as string[]);
  // An option can leave the list while it is chosen, for instance because the feature narrows the list down.
  const missing = (api["selectedItems"] as ListItem[]).filter(({ value }) => !api["collection"].has(value));
  // The browser takes even the empty option of a list with several for an answer.
  const isAllowed = host.options["multiple"] !== true || !needsValue(host.options);
  if (chosen.size === 0 && isAllowed) chosen.add("");
  const { value: _, ...props } = api["getHiddenSelectProps"]() as Props;
  const select = element as HTMLSelectElement;
  const multiple = host.options["multiple"] === true;
  const list = JSON.stringify([multiple, missing]);
  const choice = JSON.stringify([...chosen]);
  const known = filled.get(select);
  if (known?.items === items && known.list === list) {
    if (known.chosen === choice && holds(select, chosen)) return props;
    chooseAgain(select, known.options, chosen);
    known.chosen = choice;
    return props;
  }
  // First of all, because it decides how many options can be chosen.
  select.multiple = multiple;
  fillSelect(select, [{ value: "", label: "" }, ...items, ...missing], chosen);
  filled.set(select, { items, list, chosen: choice, options: new Map([...select.options].map(option => [option.value, option])) });
  return props;
}

/** Changes the choice of a select that has its options already, and touches only those that are or were chosen. */
function chooseAgain(select: HTMLSelectElement, options: ReadonlyMap<string, HTMLOptionElement>, chosen: ReadonlySet<string>): void {
  // What is chosen now, and what a reset would choose.
  for (const option of [...select.selectedOptions, ...select.querySelectorAll<HTMLOptionElement>("option[selected]")]) {
    if (!chosen.has(option.value)) choose(option, false);
  }
  for (const value of chosen) {
    const option = options.get(value);
    if (option !== undefined) choose(option, true);
  }
}

defineHost({
  definition,
  machine,
  connect,
  inspect: collectionFrom(items => collection({ items })),
  parts: { ...listParts, hiddenSelect: fillHiddenSelect },
  text: { valueText: ({ api, item }) => api["valueAsString"] || ((item["placeholder"] as string | undefined) ?? "") },
  form: { values: ["value"], controls: ["trigger"] },
});
