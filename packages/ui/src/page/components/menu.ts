import * as zag from "@zag-js/menu";
import { menu as definition } from "../../definitions.ts";
import type { Api, BehaviorHost, PartContext, Props } from "../behavior.ts";
import { groupId } from "../collections.ts";
import { defineHost } from "../host.ts";

/** Reports a choice on the item itself, so that a handler can sit right next to its label. */
function reportSelect({ element }: PartContext): Props {
  return {
    "onmenu:select": ({ detail }: CustomEvent) => element.dispatchEvent(new CustomEvent("select", { detail })),
  };
}

const optionProps = (type: "checkbox" | "radio") => (context: PartContext): Props => {
  const { api, item, element } = context;
  return api["getOptionItemProps"]({
    ...item,
    type,
    onCheckedChange: (checked: boolean) => element.dispatchEvent(new CustomEvent("checkedchange", { detail: { checked } })),
  });
};

const itemAround = (_: BehaviorHost, element: HTMLElement): string | undefined =>
  element.closest<HTMLElement>("[data-part$='item']")?.dataset["part"];

/** Indicators and texts can be inside a plain item or one that can be checked. */
function optionPart(getter: string) {
  return ({ api, item, element, host }: PartContext): Props => {
    const part = host.read(itemAround, element);
    const type = part === "checkbox-item" ? "checkbox" : part === "radio-item" ? "radio" : undefined;
    return api[getter]({ ...item, type });
  };
}

defineHost({
  definition,
  machine: zag.machine,
  connect: zag.connect,
  parts: {
    item: context => ({ ...context.api["getItemProps"](context.item), ...reportSelect(context) }),
    checkboxItem: optionProps("checkbox"),
    radioItem: optionProps("radio"),
    itemText: optionPart("getItemTextProps"),
    itemIndicator: optionPart("getItemIndicatorProps"),
    itemGroup: context => context.api["getItemGroupProps"]({ id: groupId(context) }),
    itemGroupLabel: context => context.api["getItemGroupLabelProps"]({ htmlFor: groupId(context) }),
    triggerItem: ({ api, host }) => parentApi(host)?.["getTriggerItemProps"](api) ?? {},
  },
  connected: host => {
    const { parent } = host;
    if (parent === null) return;
    host.api["setParent"](parent.machine.service);
    parent.api["setChild"](host.machine.service);
    // The trigger item is part of both menus, so it also has to follow the highlight of the outer one.
    (parent.machine as unknown as Observable).subscribe(() => queueMicrotask(() => (host as unknown as Refreshable).refresh()));
  },
});

interface Observable {
  subscribe(listener: () => void): () => void;
}
interface Refreshable {
  refresh(): void;
}

const parentApi = ({ parent }: BehaviorHost): Api | undefined => parent?.api;
