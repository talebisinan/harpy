# HoverCard

A preview shown while the pointer rests on a link.

Page code: `@harpy/ui/page/hover-card`

## Example

```tsx
import { HoverCard } from "@harpy/ui";

export default () => (
  <HoverCard.Root openDelay={100}>
    <HoverCard.Trigger href="#ada">@ada</HoverCard.Trigger>
    <HoverCard.Positioner>
      <HoverCard.Content>Ada Lovelace wrote the first program.</HoverCard.Content>
    </HoverCard.Positioner>
  </HoverCard.Root>
);
```

## Parts to style

### HoverCard.Trigger
`[data-scope="hover-card"][data-part="trigger"]`, a `<a>`
- `data-placement` = The placement of the trigger
- `data-side` = The side of the trigger that the trigger is positioned on
- `data-value` = The value of the item
- `data-current` = Present when current
- `data-state` = "open" or "closed"

### HoverCard.Positioner
`[data-scope="hover-card"][data-part="positioner"]`, a `<div>`
- `--reference-width` : The width of the reference element
- `--reference-height` : The height of the root
- `--available-width` : The available width in viewport
- `--available-height` : The available height in viewport
- `--x` : The x position for transform
- `--y` : The y position for transform
- `--z-index` : The z-index value
- `--transform-origin` : The transform origin for animations

### HoverCard.Content
`[data-scope="hover-card"][data-part="content"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-nested` = popover
- `data-has-nested` = popover
- `data-placement` = The placement of the content
- `data-side` = The side of the trigger that the content is positioned on
- `--layer-index` : The index of the dismissable in the layer stack
- `--nested-layer-count` : The number of nested hover-cards

### HoverCard.Arrow
`[data-scope="hover-card"][data-part="arrow"]`, a `<div>`
- `--arrow-size` : The size of the arrow
- `--arrow-size-half` : Half the size of the arrow
- `--arrow-background` : Use this variable to style the arrow background
- `--arrow-offset` : The offset position of the arrow

### HoverCard.ArrowTip
`[data-scope="hover-card"][data-part="arrow-tip"]`, a `<div>`

## Props of HoverCard.Root

- `open` (`boolean`): The controlled open state of the hover card
- `openDelay` (`number`, default 600): The duration from when the mouse enters the trigger until the hover card opens.
- `closeDelay` (`number`, default 300): The duration from when the mouse leaves the trigger or content until the hover card closes.
- `positioning` (`PositioningOptions`): The user provided options used to position the popover content
- `disabled` (`boolean`): Whether the hover card is disabled
- `onOpenChange` (`((details: { open: boolean }) => void)`): Function called when the hover card opens or closes.
