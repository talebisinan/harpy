# TreeView

Entries inside entries, such as folders and files. Put a Branch or Item into BranchContent. Space checks an entry that has a NodeCheckbox.

Page code: `@harpy/ui/page/tree-view`

## Example

```tsx
import { createState, Show } from "@harpy/harpy";
import { TreeView } from "@harpy/ui";

interface Entry { path: string; name: string; children?: Entry[] }

const FILES: Entry[] = [
  { path: "src", name: "src", children: [
    { path: "src/pages", name: "pages", children: [{ path: "src/pages/home.tsx", name: "home.tsx" }] },
    { path: "src/main.ts", name: "main.ts" },
  ] },
  { path: "package.json", name: "package.json" },
];

/** A folder contains more of itself. */
const Node = ({ entry }: { entry: Entry }) => (
  <Show
    when={() => entry.children !== undefined}
    fallback={<TreeView.Item value={entry.path}><TreeView.ItemText>{entry.name}</TreeView.ItemText></TreeView.Item>}
  >
    <TreeView.Branch value={entry.path}>
      <TreeView.BranchControl>
        <TreeView.BranchIndicator /> <TreeView.BranchText>{entry.name}</TreeView.BranchText>
      </TreeView.BranchControl>
      <TreeView.BranchContent>
        <TreeView.BranchIndentGuide />
        {entry.children?.map(child => <Node entry={child} />)}
      </TreeView.BranchContent>
    </TreeView.Branch>
  </Show>
);

export default () => {
  const selected = createState<string[]>([]);
  return (
    <>
      <TreeView.Root expandedValue={["src"]} selectedValue={selected} onSelectionChange={({ selectedValue }) => selected.set(selectedValue)}>
        <TreeView.Label>Files</TreeView.Label>
        <TreeView.Tree>{FILES.map(entry => <Node entry={entry} />)}</TreeView.Tree>
      </TreeView.Root>
      <output>{() => selected().join(", ")}</output>
    </>
  );
};
```

## Parts to style

### TreeView.Root
`[data-scope="tree-view"][data-part="root"]`, a `<div>`

### TreeView.Label
`[data-scope="tree-view"][data-part="label"]`, a `<span>`

### TreeView.Tree
`[data-scope="tree-view"][data-part="tree"]`, a `<div>`

### TreeView.Branch
`[data-scope="tree-view"][data-part="branch"]`, a `<div>`. Props: `value`, `label?`, `disabled?`
- `data-depth` = The depth of the item
- `data-branch`
- `data-value` = The value of the item
- `data-path` = The path of the item
- `data-selected` = Present when selected
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled
- `data-loading` = Present when loading
- `--depth` : The depth value for the Branch

### TreeView.BranchControl
`[data-scope="tree-view"][data-part="branch-control"]`, a `<div>`
- `data-path` = The path of the item
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled
- `data-selected` = Present when selected
- `data-focus` = Present when focused
- `data-renaming`
- `data-checked` = Present when checked
- `data-indeterminate`
- `data-value` = The value of the item
- `data-depth` = The depth of the item
- `data-loading` = Present when loading

### TreeView.BranchTrigger
`[data-scope="tree-view"][data-part="branch-trigger"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-state` = "open" or "closed"
- `data-value` = The value of the item
- `data-loading` = Present when loading

### TreeView.BranchIndicator
`[data-scope="tree-view"][data-part="branch-indicator"]`, a `<span>`
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled
- `data-selected` = Present when selected
- `data-focus` = Present when focused
- `data-loading` = Present when loading

### TreeView.BranchText
`[data-scope="tree-view"][data-part="branch-text"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-state` = "open" or "closed"
- `data-loading` = Present when loading

### TreeView.BranchContent
`[data-scope="tree-view"][data-part="branch-content"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-depth` = The depth of the item
- `data-path` = The path of the item
- `data-value` = The value of the item

### TreeView.BranchIndentGuide
`[data-scope="tree-view"][data-part="branch-indent-guide"]`, a `<div>`
- `data-depth` = The depth of the item

### TreeView.Item
`[data-scope="tree-view"][data-part="item"]`, a `<div>`. Props: `value`, `label?`, `disabled?`
- `data-path` = The path of the item
- `data-value` = The value of the item
- `data-focus` = Present when focused
- `data-selected` = Present when selected
- `data-disabled` = Present when disabled
- `data-renaming`
- `data-checked` = Present when checked
- `data-indeterminate`
- `data-depth` = The depth of the item
- `--depth` : The depth value for the Item

### TreeView.ItemText
`[data-scope="tree-view"][data-part="item-text"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-selected` = Present when selected
- `data-focus` = Present when focused

### TreeView.ItemIndicator
`[data-scope="tree-view"][data-part="item-indicator"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-selected` = Present when selected
- `data-focus` = Present when focused

### TreeView.NodeCheckbox
`[data-scope="tree-view"][data-part="node-checkbox"]`, a `<span>`
- `data-state` = "checked" or "unchecked" or "indeterminate"
- `data-disabled` = Present when disabled

### TreeView.NodeRenameInput
`[data-scope="tree-view"][data-part="node-rename-input"]`, a `<input>`

## Props of TreeView.Root

- `expandedValue` (`string[]`): The controlled expanded node ids
- `selectedValue` (`string[]`): The controlled selected node value
- `checkedValue` (`string[]`): The controlled checked node value
- `selectionMode` (`"single" | "multiple"`, default "single"): Whether the tree supports multiple selection - "single": only one node can be selected - "multiple": multiple nodes can be selected
- `expandOnClick` (`boolean`, default true): Whether clicking on a branch should open it or not
- `typeahead` (`boolean`, default true): Whether the tree supports typeahead search
- `renamable` (`boolean`, default false): Whether F2 renames an entry. Put a NodeRenameInput next to its text and change the name in onRenameComplete.
- `onExpandedChange` (`(details: { expandedValue: string[] }) => void`): Called when a branch opens or closes. Load its entries here if they are missing.
- `onSelectionChange` (`(details: { selectedValue: string[] }) => void`): Called when other entries are selected.
- `onCheckedChange` (`(details: { checkedValue: string[] }) => void`): Called when a NodeCheckbox is clicked.
- `onRenameComplete` (`(details: { value: string; label: string }) => void`): Called with the new name. Nothing changes until you change it.

## Keyboard, built in

- Tab: Moves focus to the tree view, placing the first tree view item in focus.
- Enter, Space: Selects the item or branch node
- ArrowDown: Moves focus to the next node
- ArrowUp: Moves focus to the previous node
- ArrowRight: When focus is on a closed branch node, opens the branch. When focus is on an open branch node, moves focus to the first item node.
- ArrowLeft: When focus is on an open branch node, closes the node. When focus is on an item or branch node, moves focus to its parent branch node.
- Home: Moves focus to first node without opening or closing a node.
- End: Moves focus to the last node that can be focused without expanding any nodes that are closed.
- a-z, A-Z: Focus moves to the next node with a name that starts with the typed character. The search logic ignores nodes that are descendants of closed branch.
- *: Expands all sibling nodes that are at the same depth as the focused node.
- Shift + ArrowDown: Moves focus to and toggles the selection state of the next node.
- Shift + ArrowUp: Moves focus to and toggles the selection state of the previous node.
- Ctrl + A: Selects all nodes in the tree. If all nodes are selected, unselects all nodes.
