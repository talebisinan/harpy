import { collection, connect, machine } from "@zag-js/tree-view";
import { capitalize } from "../../definition.ts";
import { treeView as definition } from "../../definitions.ts";
import type { Api, BehaviorHost, ItemProps, PartContext, Props } from "../behavior.ts";
import { textOf } from "../collections.ts";
import { defineHost } from "../host.ts";

interface TreeEntry {
  readonly value: string;
  readonly label: string;
  readonly disabled: boolean;
  /** Only branches have it, also empty ones. */
  readonly children?: TreeEntry[];
  readonly childrenCount?: number;
}

/** Reads the entries from the elements, which are nested like the entries. */
function readTree(host: BehaviorHost): TreeEntry[] {
  const branches = new Set(host.partsNamed("branch"));
  const childrenOf = new Map<HTMLElement | null, TreeEntry[]>([[null, []]]);
  for (const branch of branches) childrenOf.set(branch, []);
  const elements = [...branches, ...host.partsNamed("item")]
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  for (const element of elements) {
    const { value, label, disabled } = host.itemOf(element);
    const children = childrenOf.get(element);
    childrenOf.get(branchAround(element, branches))!.push({
      value: value as string,
      label: (label as string | undefined) ?? textOf(host, element, children === undefined ? "itemText" : "branchText"),
      disabled: disabled === true,
      ...(children === undefined ? {} : { children, childrenCount: children.length }),
    });
  }
  return childrenOf.get(null)!;
}

function branchAround(element: HTMLElement, branches: ReadonlySet<HTMLElement>): HTMLElement | null {
  let around = element.parentElement;
  while (around !== null && !branches.has(around)) around = around.parentElement;
  return around;
}

const latest = new WeakMap<HTMLElement, { children: TreeEntry[]; key: string; props: Props }>();

function inspect(host: BehaviorHost): Props {
  const children = host.read(readTree, host.element);
  const known = latest.get(host.element);
  if (known?.children === children) return known.props;
  const key = JSON.stringify(children);
  if (known?.key === key) {
    latest.set(host.element, { ...known, children });
    return known.props;
  }
  const props = {
    collection: collection<TreeEntry>({
      nodeToValue: ({ value }) => value,
      nodeToString: ({ label }) => label,
      rootNode: { value: "", label: "", disabled: false, children },
    }),
  };
  latest.set(host.element, { children, key, props });
  return props;
}

const nodePart = (getter: string) => ({ api, item }: Pick<PartContext, "api" | "item">): Props => {
  const indexPath = api["collection"].getIndexPath(item["value"]) as number[] | undefined;
  return indexPath === undefined ? {} : api[getter]({ node: api["collection"].at(indexPath), indexPath });
};

const PLAIN_PARTS = [
  "branchTrigger", "branchIndicator", "branchText", "branchContent", "branchIndentGuide", "itemText", "itemIndicator", "nodeRenameInput",
];

const checkboxIn = (entry: Element): HTMLElement | null => entry.querySelector("[data-part=node-checkbox]");
const ownCheckbox = (_: BehaviorHost, entry: Element): HTMLElement | null => checkboxIn(entry);
/** An entry says itself whether it is checked, because the focus is on the entry and never on its checkbox. */
const checkedState = ({ api, item, host }: PartContext, entry: Element): Props =>
  (host.read(ownCheckbox, entry) === null ? {} : { "aria-checked": nodePart("getNodeCheckboxProps")({ api, item })["aria-checked"] });

/**
 * The part of a branch that takes the focus is the tree item. In Zag.js that is
 * the element around it, so a screen reader would only announce a button.
 */
function branchControl(context: PartContext): Props {
  const { api, item, element } = context;
  const branch = nodePart("getBranchProps")({ api, item });
  return {
    ...nodePart("getBranchControlProps")({ api, item }),
    ...Object.fromEntries(["role", "aria-level", "aria-selected", "aria-expanded", "aria-disabled"].map(name => [name, branch[name]])),
    ...checkedState(context, element),
  };
}

function branch({ api, item }: PartContext): Props {
  const props = nodePart("getBranchProps")({ api, item });
  return { ...Object.fromEntries(Object.entries(props).filter(([name]) => !name.startsWith("aria-"))), role: "none" };
}

/** Space checks an entry that has a checkbox. Zag.js only does it with the pointer. */
function tree({ api }: PartContext): Props {
  const props = api["getTreeProps"]() as Props;
  return {
    ...props,
    onkeydown: (event: KeyboardEvent) => {
      const entry = (event.target as Element).closest<HTMLElement>("[role=treeitem]");
      const checkbox = event.key === " " && entry === event.target ? checkboxIn(entry!) : null;
      if (checkbox === null) return (props["onkeydown"] as (event: KeyboardEvent) => void)(event);
      event.preventDefault();
      checkbox.click();
    },
  };
}

defineHost({
  definition,
  machine,
  connect,
  inspect,
  settings: ({ renamable }) => (renamable === true ? { canRename: () => true } : {}),
  setters: { checkedValue: "setChecked" },
  parts: {
    ...Object.fromEntries(PLAIN_PARTS.map(name => [name, nodePart(`get${capitalize(name)}Props`)])),
    tree,
    branch,
    branchControl,
    item: context => ({ ...nodePart("getItemProps")(context), ...checkedState(context, context.element) }),
    nodeCheckbox: context => {
      const { role: _, tabindex: __, "aria-label": ___, "aria-checked": ____, ...props } = nodePart("getNodeCheckboxProps")(context);
      return { ...props, "aria-hidden": true };
    },
  },
});
