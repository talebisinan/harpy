import * as zag from "@zag-js/combobox";
import { combobox as definition } from "../../definitions.ts";
import type { BehaviorHost, PartContext, Props } from "../behavior.ts";
import { collectionFrom, listParts, type ListItem } from "../collections.ts";
import { type Choice, fillSelect, needsValue, sentField } from "../form.ts";
import { defineHost } from "../host.ts";

/** What the person has typed since the list opened. Choosing an option also changes the text but must not filter. */
const queries = new WeakMap<HTMLElement, string>();

/**
 * The text that a choice has left in the field, such as the search with selectionBehavior "preserve". It is not the
 * person's own entry until they type again. `null` stands for a choice whose text is still to be seen.
 */
const leftovers = new WeakMap<HTMLElement, string | null>();

const FILTERS: Record<string, (label: string, query: string) => boolean> = {
  contains: (label, query) => label.includes(query),
  startsWith: (label, query) => label.startsWith(query),
  none: () => true,
};

/** The last search in each list of options, so that moving through what was found does not search again. */
const found = new WeakMap<ListItem[], { query: string; filter: string; items: ListItem[] }>();

function matching({ element }: BehaviorHost, items: ListItem[], { filter = "contains" }: { filter?: string }): ListItem[] {
  const query = (queries.get(element) ?? "").trim().toLocaleLowerCase();
  if (query === "") return items;
  const last = found.get(items);
  if (last?.query === query && last.filter === filter) return last.items;
  const matches = FILTERS[filter] ?? FILTERS["contains"]!;
  const matching = items.filter(({ label }) => matches(label.toLocaleLowerCase(), query));
  found.set(items, { query, filter, items: matching });
  return matching;
}

const isListed = ({ api }: PartContext, value: unknown): boolean => api["collection"].has(value);

const valuesIn = (host: BehaviorHost, group: HTMLElement): unknown[] =>
  host.partsIn(group, "item").map(element => host.itemOf(element)["value"]);

/** Whether a select of our own goes with the form. Otherwise the text field does, which holds only one choice. */
const sendsChoices = ({ options }: BehaviorHost): boolean => options["multiple"] === true || options["formValue"] === "value";

function input({ api, host }: PartContext): Props {
  const props = api["getInputProps"]() as Props;
  if (!sendsChoices(host)) return props;
  return { ...props, name: undefined, required: undefined, "aria-required": host.options["required"] === true || undefined };
}

/** What a form gets. The text counts only if the person may write what is not in the list. */
function choicesToSend({ api, element, options }: BehaviorHost, labels: ReadonlyMap<string, string>): Choice[] {
  const text = api["inputValue"] as string;
  if (leftovers.get(element) === null) leftovers.set(element, text);
  const chosen = (api["value"] as string[]).map((value): Choice => ({ value, label: labels.get(value) ?? value }));
  const names = chosen.map(({ label }) => label);
  const isOwnText = options["allowCustomValue"] === true && text !== "" && text !== leftovers.get(element)
    && !names.includes(text) && text !== names.join(", ");
  const own = { value: isOwnText ? text : "", label: isOwnText ? text : "" };
  if (chosen.length === 0) return [own];
  const sent = options["formValue"] === "text" ? names.map(label => ({ value: label, label })) : chosen;
  if (!isOwnText) return sent;
  // One choice is replaced by what the person writes instead. With several, that is one more.
  return options["multiple"] === true ? [...sent, own] : [own];
}

/** The texts of what is or was chosen. Options come and go, because a feature loads them and typing narrows them down. */
const knownLabels = new WeakMap<BehaviorHost, Map<string, string>>();

function learnLabels(host: BehaviorHost): ReadonlyMap<string, string> {
  const { api, options, machine: { service } } = host;
  const isFirstTime = !knownLabels.has(host);
  const known = knownLabels.get(host) ?? new Map<string, string>();
  knownLabels.set(host, known);
  for (const value of api["value"] as string[]) {
    const label = (api["collection"].find(value) as ListItem | null)?.label;
    if (label === undefined) continue;
    // The option came after its value. The field was empty until now, and so was what a form got.
    const isLate = !isFirstTime && !known.has(value) && api["inputValue"] === "" && options["multiple"] !== true;
    known.set(value, label);
    const isAtRest = service.prop("selectionBehavior") === "replace" && !host.partsNamed("input").includes(document.activeElement as HTMLElement);
    if (isLate && isAtRest) service.context.set("inputValue", label);
  }
  return known;
}

function sendChoices(host: BehaviorHost): void {
  const labels = learnLabels(host);
  const { name, form, disabled } = host.options;
  const wanted = sendsChoices(host) ? { name, form, disabled, required: needsValue(host.options) } : null;
  const select = sentField(host, "select", wanted, () => host.partsNamed("input")[0]?.focus());
  if (select === null) return;
  const choices = choicesToSend(host, labels);
  const isEmpty = choices.every(({ value }) => value === "");
  select.multiple = host.options["multiple"] === true;
  fillSelect(select, choices, new Set(isEmpty && select.required ? [] : choices.map(({ value }) => value)));
}

defineHost({
  definition,
  machine: zag.machine,
  connect: zag.connect,
  inspect: collectionFrom(items => zag.collection({ items }), matching),
  parts: {
    ...listParts,
    input,
    item: context => ({ ...listParts.item(context), hidden: !isListed(context, context.item["value"]) }),
    itemGroup: context => ({
      ...listParts.itemGroup(context),
      hidden: !context.host.read(valuesIn, context.element).some(value => isListed(context, value)),
    }),
    empty: ({ api }) => ({ role: "presentation", hidden: api["collection"].size > 0 }),
  },
  form: {
    values: ["value", "inputValue"],
    // The options can have come after the start, and with them the text of the first choice.
    firstValue: (name, first, { prop, context }) => (name === "inputValue" && prop("selectionBehavior") === "replace"
      ? prop("collection").stringifyMany(context.get("value")) || first
      : first),
    controls: ["input"],
  },
  refreshed: sendChoices,
  connected: ({ element }) => {
    element.addEventListener("valuechange", () => leftovers.set(element, null));
    element.addEventListener("inputvaluechange", event => {
      const { inputValue, reason } = (event as CustomEvent<zag.InputValueChangeDetails>).detail;
      if (reason === "input-change") leftovers.delete(element);
      queries.set(element, reason === "input-change" ? inputValue : "");
    });
    element.addEventListener("openchange", event => {
      const { open, reason } = (event as CustomEvent<zag.OpenChangeDetails>).detail;
      // Choosing what is chosen already changes no value.
      if (reason === "item-select") leftovers.set(element, null);
      if (!open) queries.delete(element);
    });
  },
});
