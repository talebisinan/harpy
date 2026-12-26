# Select

One or several options out of a list that opens.

Page code: `@harpy/ui/page/select`

## Example

```tsx
import { createState } from "@harpy/harpy";
import { Select } from "@harpy/ui";

export default () => {
  const size = createState<string[]>([]);
  return (
    <>
      <Select.Root value={size} onValueChange={({ value }) => size.set(value)} name="size">
        <Select.Label>Size</Select.Label>
        <Select.Control>
          <Select.Trigger>
            <Select.ValueText placeholder="Choose a size" /> <Select.Indicator />
          </Select.Trigger>
        </Select.Control>
        <Select.Positioner>
          <Select.Content>
            <Select.ItemGroup>
              <Select.ItemGroupLabel>Adults</Select.ItemGroupLabel>
              <Select.Item value="s"><Select.ItemText>Small</Select.ItemText> <Select.ItemIndicator /></Select.Item>
              <Select.Item value="m"><Select.ItemText>Medium</Select.ItemText> <Select.ItemIndicator /></Select.Item>
              <Select.Item value="l" disabled><Select.ItemText>Large</Select.ItemText></Select.Item>
            </Select.ItemGroup>
          </Select.Content>
        </Select.Positioner>
      </Select.Root>
      <output>{() => size().join(", ")}</output>
    </>
  );
};
```

## Parts to style

### Select.Root
`[data-scope="select"][data-part="root"]`, a `<div>`
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only

### Select.Label
`[data-scope="select"][data-part="label"]`, a `<label>`
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only
- `data-required` = Present when required

### Select.Control
`[data-scope="select"][data-part="control"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-focus` = Present when focused
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid

### Select.Trigger
`[data-scope="select"][data-part="trigger"]`, a `<button>`
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only
- `data-placement` = The placement of the trigger
- `data-side` = The side of the trigger that the trigger is positioned on
- `data-placeholder-shown` = Present when placeholder is shown

### Select.ValueText
`[data-scope="select"][data-part="value-text"]`, a `<span>`. Props: `placeholder?`
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-focus` = Present when focused

### Select.Indicator
`[data-scope="select"][data-part="indicator"]`, a `<span>`
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only

### Select.ClearTrigger
`[data-scope="select"][data-part="clear-trigger"]`, a `<button>`
- `data-invalid` = Present when invalid

### Select.Positioner
`[data-scope="select"][data-part="positioner"]`, a `<div>`
- `--reference-width` : The width of the reference element
- `--reference-height` : The height of the root
- `--available-width` : The available width in viewport
- `--available-height` : The available height in viewport
- `--x` : The x position for transform
- `--y` : The y position for transform
- `--z-index` : The z-index value
- `--transform-origin` : The transform origin for animations

### Select.Content
`[data-scope="select"][data-part="content"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-nested` = listbox
- `data-has-nested` = listbox
- `data-placement` = The placement of the content
- `data-side` = The side of the trigger that the content is positioned on
- `data-activedescendant` = The id the active descendant of the content
- `--layer-index` : The index of the dismissable in the layer stack
- `--nested-layer-count` : The number of nested selects

### Select.ItemGroup
`[data-scope="select"][data-part="item-group"]`, a `<div>`
- `data-disabled` = Present when disabled

### Select.ItemGroupLabel
`[data-scope="select"][data-part="item-group-label"]`, a `<div>`

### Select.Item
`[data-scope="select"][data-part="item"]`, a `<div>`. Props: `value`, `label?`, `disabled?`
- `data-value` = The value of the item
- `data-state` = "checked" or "unchecked"
- `data-highlighted` = Present when highlighted
- `data-disabled` = Present when disabled

### Select.ItemText
`[data-scope="select"][data-part="item-text"]`, a `<span>`
- `data-state` = "checked" or "unchecked"
- `data-disabled` = Present when disabled
- `data-highlighted` = Present when highlighted

### Select.ItemIndicator
`[data-scope="select"][data-part="item-indicator"]`, a `<span>`
- `data-state` = "checked" or "unchecked"

## Props of Select.Root

- `value` (`string[]`): The controlled keys of the selected items
- `open` (`boolean`): Whether the select menu is open
- `disabled` (`boolean`): Whether the select is disabled
- `invalid` (`boolean`): Whether the select is invalid
- `readOnly` (`boolean`): Whether the select is read-only
- `required` (`boolean`): Whether the select is required
- `name` (`string`): The `name` attribute of the underlying select.
- `form` (`string`): The associate form of the underlying select.
- `multiple` (`boolean`): Whether to allow multiple selection
- `closeOnSelect` (`boolean`, default true): Whether the select should close after an item is selected
- `deselectable` (`boolean`): Whether the value can be cleared by clicking the selected item. **Note:** this is only applicable for single selection
- `loopFocus` (`boolean`, default false): Whether to loop the keyboard navigation through the options
- `positioning` (`PositioningOptions`): The positioning options of the menu.
- `autoComplete` (`string`): The autocomplete attribute for the hidden select. Enables browser autofill (e.g. "address-level1" for state).
- `onValueChange` (`((details: { value: string[]; items: { value: string; label: string; disabled: boolean }[] }) => void)`): The callback fired when the selected item changes.
- `onOpenChange` (`((details: { open: boolean; value: string[] }) => void)`): Function called when the popup is opened
- `onHighlightChange` (`((details: { highlightedValue: string | null; highlightedItem: { value: string; label: string; disabled: boolean } | null; highlightedIndex: number }) => void)`): The callback fired when the highlighted item changes.

## Keyboard, built in

- Space: When focus is on trigger, opens the select and focuses the first selected item.When focus is on the content, selects the highlighted item.
- Enter: When focus is on trigger, opens the select and focuses the first selected item.When focus is on content, selects the focused item.
- ArrowDown: When focus is on trigger, opens the select.When focus is on content, moves focus to the next item.
- ArrowUp: When focus is on trigger, opens the select.When focus is on content, moves focus to the previous item.
- Esc: Closes the select and moves focus to trigger.
- A-Z, a-z: When focus is on trigger, selects the item whose label starts with the typed character.When focus is on the listbox, moves focus to the next item with a label that starts with the typed character.
