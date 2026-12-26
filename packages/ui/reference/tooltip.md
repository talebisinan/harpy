# Tooltip

A short hint for the element under the pointer or with the focus.

Page code: `@harpy/ui/page/tooltip`

## Example

```tsx
import { Tooltip } from "@harpy/ui";

export default () => (
  <Tooltip.Root openDelay={0}>
    <Tooltip.Trigger>Archive</Tooltip.Trigger>
    <Tooltip.Positioner>
      <Tooltip.Content>Moves it out of your inbox</Tooltip.Content>
    </Tooltip.Positioner>
  </Tooltip.Root>
);
```

## Parts to style

### Tooltip.Trigger
`[data-scope="tooltip"][data-part="trigger"]`, a `<button>`
- `data-value` = The value of the item
- `data-current` = Present when current
- `data-expanded` = Present when expanded
- `data-state` = "open" or "closed"

### Tooltip.Positioner
`[data-scope="tooltip"][data-part="positioner"]`, a `<div>`
- `--reference-width` : The width of the reference element
- `--reference-height` : The height of the root
- `--available-width` : The available width in viewport
- `--available-height` : The available height in viewport
- `--x` : The x position for transform
- `--y` : The y position for transform
- `--z-index` : The z-index value
- `--transform-origin` : The transform origin for animations

### Tooltip.Content
`[data-scope="tooltip"][data-part="content"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-instant`
- `data-placement` = The placement of the content
- `data-side` = The side of the trigger that the content is positioned on

### Tooltip.Arrow
`[data-scope="tooltip"][data-part="arrow"]`, a `<div>`
- `--arrow-size` : The size of the arrow
- `--arrow-size-half` : Half the size of the arrow
- `--arrow-background` : Use this variable to style the arrow background
- `--arrow-offset` : The offset position of the arrow

### Tooltip.ArrowTip
`[data-scope="tooltip"][data-part="arrow-tip"]`, a `<div>`

## Props of Tooltip.Root

- `open` (`boolean`): The controlled open state of the tooltip
- `openDelay` (`number`, default 400): The open delay of the tooltip.
- `closeDelay` (`number`, default 150): The close delay of the tooltip.
- `interactive` (`boolean`, default false): Whether the tooltip's content is interactive. In this mode, the tooltip will remain open when user hovers over the content.
- `positioning` (`PositioningOptions`): The user provided options used to position the popover content
- `disabled` (`boolean`): Whether the tooltip is disabled
- `onOpenChange` (`((details: { open: boolean }) => void)`): Function called when the tooltip is opened.

## Keyboard, built in

- Tab: Opens/closes the tooltip without delay.
- Escape: If open, closes the tooltip without delay.
