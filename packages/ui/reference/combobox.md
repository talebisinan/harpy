# Combobox

A text field that suggests options. It filters them by what was typed unless filter is "none".

Page code: `@harpy/ui/page/combobox`

## Example

```tsx
import { createState, For } from "@harpy/harpy";
import { Combobox } from "@harpy/ui";

const COUNTRIES = ["Denmark", "France", "Germany", "Norway", "Sweden"];

export default () => {
  const country = createState<string[]>([]);
  return (
    <>
      <Combobox.Root value={country} onValueChange={({ value }) => country.set(value)} openOnClick>
        <Combobox.Label>Country</Combobox.Label>
        <Combobox.Control>
          <Combobox.Input placeholder="Type to search" />
          <Combobox.Trigger aria-label="Show countries" />
        </Combobox.Control>
        <Combobox.Positioner>
          <Combobox.Content>
            <Combobox.Empty>No country found</Combobox.Empty>
            <For each={COUNTRIES} key={name => name}>
              {name => (
                <Combobox.Item value={name}>
                  <Combobox.ItemText>{name}</Combobox.ItemText>
                  <Combobox.ItemIndicator />
                </Combobox.Item>
              )}
            </For>
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox.Root>
      <output>{() => country().join(", ")}</output>
    </>
  );
};
```

## Parts to style

### Combobox.Root
`[data-scope="combobox"][data-part="root"]`, a `<div>`
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only

### Combobox.Label
`[data-scope="combobox"][data-part="label"]`, a `<label>`
- `data-readonly` = Present when read-only
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-required` = Present when required
- `data-focus` = Present when focused

### Combobox.Control
`[data-scope="combobox"][data-part="control"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-focus` = Present when focused
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid

### Combobox.Input
`[data-scope="combobox"][data-part="input"]`, a `<input>`
- `data-invalid` = Present when invalid
- `data-autofocus`
- `data-state` = "open" or "closed"

### Combobox.Trigger
`[data-scope="combobox"][data-part="trigger"]`, a `<button>`
- `data-state` = "open" or "closed"
- `data-invalid` = Present when invalid
- `data-focusable`
- `data-readonly` = Present when read-only
- `data-disabled` = Present when disabled

### Combobox.ClearTrigger
`[data-scope="combobox"][data-part="clear-trigger"]`, a `<button>`
- `data-invalid` = Present when invalid

### Combobox.Positioner
`[data-scope="combobox"][data-part="positioner"]`, a `<div>`
- `--reference-width` : The width of the reference element
- `--reference-height` : The height of the root
- `--available-width` : The available width in viewport
- `--available-height` : The available height in viewport
- `--x` : The x position for transform
- `--y` : The y position for transform
- `--z-index` : The z-index value
- `--transform-origin` : The transform origin for animations

### Combobox.Content
`[data-scope="combobox"][data-part="content"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-nested` = listbox
- `data-has-nested` = listbox
- `data-placement` = The placement of the content
- `data-side` = The side of the trigger that the content is positioned on
- `data-empty` = Present when the content is empty
- `--layer-index` : The index of the dismissable in the layer stack
- `--nested-layer-count` : The number of nested comboboxs

### Combobox.List
`[data-scope="combobox"][data-part="list"]`, a `<div>`
- `data-empty` = Present when the content is empty

### Combobox.Empty
`[data-scope="combobox"][data-part="empty"]`, a `<div>`

### Combobox.ItemGroup
`[data-scope="combobox"][data-part="item-group"]`, a `<div>`
- `data-empty` = Present when the content is empty

### Combobox.ItemGroupLabel
`[data-scope="combobox"][data-part="item-group-label"]`, a `<div>`

### Combobox.Item
`[data-scope="combobox"][data-part="item"]`, a `<div>`. Props: `value`, `label?`, `disabled?`
- `data-highlighted` = Present when highlighted
- `data-state` = "checked" or "unchecked"
- `data-disabled` = Present when disabled
- `data-value` = The value of the item

### Combobox.ItemText
`[data-scope="combobox"][data-part="item-text"]`, a `<span>`
- `data-state` = "checked" or "unchecked"
- `data-disabled` = Present when disabled
- `data-highlighted` = Present when highlighted

### Combobox.ItemIndicator
`[data-scope="combobox"][data-part="item-indicator"]`, a `<span>`
- `data-state` = "checked" or "unchecked"

## Props of Combobox.Root

- `value` (`string[]`): The controlled value of the combobox's selected items
- `inputValue` (`string`): The controlled value of the combobox's input
- `open` (`boolean`): The controlled open state of the combobox
- `disabled` (`boolean`): Whether the combobox is disabled
- `invalid` (`boolean`): Whether the combobox is invalid
- `readOnly` (`boolean`): Whether the combobox is readonly. This puts the combobox in a "non-editable" mode but the user can still interact with it
- `required` (`boolean`): Whether the combobox is required
- `name` (`string`): The `name` attribute of the combobox's input. Useful for form submission
- `form` (`string`): The associate form of the combobox.
- `filter` (`"contains" | "startsWith" | "none"`, default "contains"): How the page narrows down the options while the person types. Use "none" to do it in the feature with onInputValueChange.
- `multiple` (`boolean`): Whether to allow multiple selection. **Good to know:** When `multiple` is `true`, the `selectionBehavior` is automatically set to `clear`. It is recommended to render the selected items in a separate container.
- `closeOnSelect` (`boolean`): Whether to close the combobox when an item is selected.
- `openOnClick` (`boolean`, default false): Whether to open the combobox popup on initial click on the input
- `allowCustomValue` (`boolean`): Whether to allow typing custom values in the input
- `inputBehavior` (`"autohighlight" | "autocomplete" | "none"`, default "none"): Defines the auto-completion behavior of the combobox. - `autohighlight`: The first focused item is highlighted as the user types - `autocomplete`: Navigating the listbox with the arrow keys selects the item and the input is updated
- `selectionBehavior` (`"clear" | "replace" | "preserve"`, default "replace"): The behavior of the combobox input when an item is selected - `replace`: The selected item string is set as the input value - `clear`: The input value is cleared - `preserve`: The input value is preserved
- `loopFocus` (`boolean`, default true): Whether to loop the keyboard navigation through the items
- `placeholder` (`string`): The placeholder text of the combobox's input
- `positioning` (`PositioningOptions`, default { placement: "bottom-start" }): The positioning options to dynamically position the menu
- `loading` (`boolean`, default false): Whether options are still on their way. Screen readers hear about it.
- `formValue` (`"text" | "value"`, default "text", or "value" with multiple): What a form gets: the text of the chosen option, such as "Germany", or its value, such as "de". With multiple, a form gets one entry per choice, and it is the value unless you ask for the text. Where allowCustomValue lets people write something of their own, a form gets what they wrote, with multiple as one more entry.
- `onValueChange` (`((details: { value: string[]; items: { value: string; label: string; disabled: boolean }[] }) => void)`): Function called when a new item is selected
- `onInputValueChange` (`((details: { inputValue: string; reason?: InputValueChangeReason }) => void)`): Function called when the input's value changes
- `onOpenChange` (`((details: { open: boolean; reason?: OpenChangeReason; value: string[] }) => void)`): Function called when the popup is opened
- `onHighlightChange` (`((details: { highlightedValue: string | null; highlightedItem: { value: string; label: string; disabled: boolean } | null }) => void)`): Function called when an item is highlighted using the pointer or keyboard navigation.

## Keyboard, built in

- ArrowDown: When the combobox is closed, opens the listbox and highlights to the first option. When the combobox is open, moves focus to the next option.
- ArrowUp: When the combobox is closed, opens the listbox and highlights to the last option. When the combobox is open, moves focus to the previous option.
- Home: When the combobox is open, moves focus to the first option.
- End: When the combobox is open, moves focus to the last option.
- Escape: Closes the listbox.
- Enter: Selects the highlighted option and closes the combobox.
- Esc: Closes the combobox
