import type { BehaviorHost, ItemProps, PartContext, Props } from "./behavior.ts";

export interface ListItem {
  readonly value: string;
  readonly label: string;
  readonly disabled: boolean;
}

/** Reads the options of a list from its elements. */
export function readItems(host: BehaviorHost): ListItem[] {
  return host.partsNamed("item").map(element => {
    const { value, label, disabled } = host.itemOf(element);
    return {
      value: value as string,
      label: (label as string | undefined) ?? textOf(host, element, "itemText"),
      disabled: disabled === true,
    };
  });
}

export function textOf(host: BehaviorHost, item: HTMLElement, textPart: string): string {
  const text = host.partsIn(item, textPart)[0] ?? item;
  return text.textContent?.trim() ?? "";
}

/** Builds a collection again only when the options are not the same any more. */
export function collectionFrom<C>(build: (items: ListItem[]) => C, choose = (_: BehaviorHost, items: ListItem[], __: ItemProps) => items) {
  const latest = new WeakMap<HTMLElement, { items: ListItem[]; key: string; props: { collection: C } }>();
  return (host: BehaviorHost, options: ItemProps): Props => {
    const items = choose(host, host.read(readItems, host.element), options);
    const known = latest.get(host.element);
    if (known?.items === items) return known.props;
    const key = JSON.stringify(items);
    const props = known?.key === key ? known.props : { collection: build(items) };
    latest.set(host.element, { items, key, props });
    return props;
  };
}

const groupIds = new WeakMap<Element, string>();
let nextGroup = 1;

/** Connects a group with its label, without anybody having to invent an id. */
export function groupId({ element, host }: PartContext): string {
  const group = host.read(groupAround, element);
  const id = groupIds.get(group) ?? `group-${nextGroup++}`;
  groupIds.set(group, id);
  return id;
}

const groupAround = (_: BehaviorHost, element: HTMLElement): Element => element.closest("[data-part='item-group']") ?? element;

const asListItem = ({ value, label, disabled }: ItemProps): { item: ListItem } =>
  ({ item: { value: value as string, label: (label as string | undefined) ?? "", disabled: disabled === true } });

/** Parts that lists with a collection have in common. */
export const listParts = {
  item: ({ api, item }: PartContext): Props => api["getItemProps"](asListItem(item)),
  itemText: ({ api, item }: PartContext): Props => api["getItemTextProps"](asListItem(item)),
  itemIndicator: ({ api, item }: PartContext): Props => api["getItemIndicatorProps"](asListItem(item)),
  itemGroup: (context: PartContext): Props => context.api["getItemGroupProps"]({ id: groupId(context) }),
  itemGroupLabel: (context: PartContext): Props => context.api["getItemGroupLabelProps"]({ htmlFor: groupId(context) }),
};
