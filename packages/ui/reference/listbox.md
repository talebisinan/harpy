# Listbox

Options that are always visible, for choosing one or several.

Page code: `@harpy/ui/page/listbox`

## Example

```tsx
import { Listbox } from "@harpy/ui";

export default () => (
  <Listbox.Root value={["email"]} selectionMode="multiple">
    <Listbox.Label>Notify me by</Listbox.Label>
    <Listbox.Content>
      <Listbox.Item value="email">Email</Listbox.Item>
      <Listbox.Item value="phone">Phone</Listbox.Item>
      <Listbox.Item value="post" disabled>Post</Listbox.Item>
    </Listbox.Content>
  </Listbox.Root>
);
```

## Parts to style

### Listbox.Root
`[data-scope="listbox"][data-part="root"]`, a `<div>`
- `data-orientation` = The orientation of the listbox
- `data-disabled` = Present when disabled

### Listbox.Label
`[data-scope="listbox"][data-part="label"]`, a `<span>`
- `data-disabled` = Present when disabled

### Listbox.Content
`[data-scope="listbox"][data-part="content"]`, a `<div>`
- `data-activedescendant` = The id the active descendant of the content
- `data-orientation` = The orientation of the content
- `data-layout`
- `data-empty` = Present when the content is empty
- `--column-count` : The column count value for the Content

### Listbox.ItemGroup
`[data-scope="listbox"][data-part="item-group"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the item
- `data-empty` = Present when the content is empty

### Listbox.ItemGroupLabel
`[data-scope="listbox"][data-part="item-group-label"]`, a `<div>`

### Listbox.Item
`[data-scope="listbox"][data-part="item"]`, a `<div>`. Props: `value`, `label?`, `disabled?`
- `data-value` = The value of the item
- `data-selected` = Present when selected
- `data-layout`
- `data-state` = "checked" or "unchecked"
- `data-orientation` = The orientation of the item
- `data-highlighted` = Present when highlighted
- `data-disabled` = Present when disabled

### Listbox.ItemText
`[data-scope="listbox"][data-part="item-text"]`, a `<span>`
- `data-state` = "checked" or "unchecked"
- `data-disabled` = Present when disabled
- `data-highlighted` = Present when highlighted

### Listbox.ItemIndicator
`[data-scope="listbox"][data-part="item-indicator"]`, a `<span>`
- `data-state` = "checked" or "unchecked"

## Props of Listbox.Root

- `value` (`string[]`): The controlled keys of the selected items
- `selectionMode` (`SelectionMode`, default "single"): How multiple selection should behave in the listbox. - `single`: The user can select a single item. - `multiple`: The user can select multiple items without using modifier keys. - `extended`: The user can select multiple items by using modifier keys.
- `orientation` (`"horizontal" | "vertical"`, default "vertical"): The orientation of the listbox.
- `loopFocus` (`boolean`, default false): Whether to loop the keyboard navigation through the options
- `disabled` (`boolean`): Whether the listbox is disabled
- `deselectable` (`boolean`): Whether to disallow empty selection
- `selectOnHighlight` (`boolean`): Whether to select the item when it is highlighted
- `typeahead` (`boolean`): Whether to enable typeahead on the listbox
- `onValueChange` (`((details: { value: string[]; items: { value: string; label: string; disabled: boolean }[] }) => void)`): The callback fired when the selected item changes.
- `onHighlightChange` (`((details: { highlightedValue: string | null; highlightedItem: { value: string; label: string; disabled: boolean } | null; highlightedIndex: number }) => void)`): The callback fired when the highlighted item changes.
