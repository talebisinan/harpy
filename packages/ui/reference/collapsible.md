# Collapsible

One area that opens and closes.

Page code: `@harpy/ui/page/collapsible`

## Example

```tsx
import { Collapsible } from "@harpy/ui";

export default () => (
  <Collapsible.Root>
    <Collapsible.Trigger>Details <Collapsible.Indicator /></Collapsible.Trigger>
    <Collapsible.Content>Sent on Monday.</Collapsible.Content>
  </Collapsible.Root>
);
```

## Parts to style

### Collapsible.Root
`[data-scope="collapsible"][data-part="root"]`, a `<div>`
- `data-state` = "open" or "closed"

### Collapsible.Trigger
`[data-scope="collapsible"][data-part="trigger"]`, a `<button>`
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled

### Collapsible.Indicator
`[data-scope="collapsible"][data-part="indicator"]`, a `<span>`
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled

### Collapsible.Content
`[data-scope="collapsible"][data-part="content"]`, a `<div>`
- `data-collapsible`
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled
- `data-has-collapsed-size` = Present when the content has collapsed width or height
- `--height` : The height of the element
- `--width` : The width of the element
- `--collapsed-height` : The height of the Content
- `--collapsed-width` : The width of the Content

## Props of Collapsible.Root

- `open` (`boolean`): The controlled open state of the collapsible.
- `disabled` (`boolean`): Whether the collapsible is disabled.
- `collapsedHeight` (`number | string`): The height of the content when collapsed.
- `collapsedWidth` (`number | string`): The width of the content when collapsed.
- `onOpenChange` (`((details: { open: boolean }) => void)`): The callback invoked when the open state changes.

## Keyboard, built in

- Space: Opens/closes the collapsible.
- Enter: Opens/closes the collapsible.
