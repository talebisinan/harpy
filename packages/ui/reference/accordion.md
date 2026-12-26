# Accordion

Sections that open and close under their headings.

Page code: `@harpy/ui/page/accordion`

## Example

```tsx
import { Accordion } from "@harpy/ui";

export default () => (
  <Accordion.Root value={["shipping"]} collapsible>
    <Accordion.Item value="shipping">
      <h3><Accordion.ItemTrigger>Shipping <Accordion.ItemIndicator /></Accordion.ItemTrigger></h3>
      <Accordion.ItemContent>We ship within two days.</Accordion.ItemContent>
    </Accordion.Item>
    <Accordion.Item value="returns">
      <h3><Accordion.ItemTrigger>Returns <Accordion.ItemIndicator /></Accordion.ItemTrigger></h3>
      <Accordion.ItemContent>You have 30 days.</Accordion.ItemContent>
    </Accordion.Item>
  </Accordion.Root>
);
```

## Parts to style

### Accordion.Root
`[data-scope="accordion"][data-part="root"]`, a `<div>`
- `data-orientation` = The orientation of the accordion

### Accordion.Item
`[data-scope="accordion"][data-part="item"]`, a `<div>`. Props: `value`, `disabled?`
- `data-state` = "open" or "closed"
- `data-focus` = Present when focused
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the item

### Accordion.ItemTrigger
`[data-scope="accordion"][data-part="item-trigger"]`, a `<button>`
- `data-orientation` = The orientation of the item
- `data-state` = "open" or "closed"
- `data-focus` = Present when focused

### Accordion.ItemIndicator
`[data-scope="accordion"][data-part="item-indicator"]`, a `<span>`
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled
- `data-focus` = Present when focused
- `data-orientation` = The orientation of the item

### Accordion.ItemContent
`[data-scope="accordion"][data-part="item-content"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled
- `data-focus` = Present when focused
- `data-orientation` = The orientation of the item

## Props of Accordion.Root

- `value` (`string[]`): The controlled value of the expanded accordion items.
- `multiple` (`boolean`, default false): Whether multiple accordion items can be expanded at the same time.
- `collapsible` (`boolean`, default false): Whether an accordion item can be closed after it has been expanded.
- `orientation` (`"horizontal" | "vertical"`, default "vertical"): The orientation of the accordion items.
- `disabled` (`boolean`): Whether the accordion items are disabled
- `onValueChange` (`((details: { value: string[] }) => void)`): The callback fired when the state of expanded/collapsed accordion items changes.

## Keyboard, built in

- Space: When focus is on an trigger of a collapsed item, the item is expanded
- Enter: When focus is on an trigger of a collapsed section, expands the section.
- Tab: Moves focus to the next focusable element
- Shift + Tab: Moves focus to the previous focusable element
- ArrowDown: Moves focus to the next trigger
- ArrowUp: Moves focus to the previous trigger.
- Home: When focus is on an trigger, moves focus to the first trigger.
- End: When focus is on an trigger, moves focus to the last trigger.
