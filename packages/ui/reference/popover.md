# Popover

A small window next to the button that opens it.

Page code: `@harpy/ui/page/popover`

## Example

```tsx
import { Popover } from "@harpy/ui";

export default () => (
  <Popover.Root>
    <Popover.Trigger>Share</Popover.Trigger>
    <Popover.Positioner>
      <Popover.Content>
        <Popover.Arrow><Popover.ArrowTip /></Popover.Arrow>
        <Popover.Title>Share this page</Popover.Title>
        <Popover.Description>Anyone with the link can read it.</Popover.Description>
        <Popover.CloseTrigger>Done</Popover.CloseTrigger>
      </Popover.Content>
    </Popover.Positioner>
  </Popover.Root>
);
```

## Parts to style

### Popover.Trigger
`[data-scope="popover"][data-part="trigger"]`, a `<button>`
- `data-placement` = The placement of the trigger
- `data-side` = The side of the trigger that the trigger is positioned on
- `data-value` = The value of the item
- `data-current` = Present when current
- `data-state` = "open" or "closed"

### Popover.Indicator
`[data-scope="popover"][data-part="indicator"]`, a `<span>`
- `data-state` = "open" or "closed"

### Popover.Anchor
`[data-scope="popover"][data-part="anchor"]`, a `<div>`

### Popover.Positioner
`[data-scope="popover"][data-part="positioner"]`, a `<div>`
- `--reference-width` : The width of the reference element
- `--reference-height` : The height of the root
- `--available-width` : The available width in viewport
- `--available-height` : The available height in viewport
- `--x` : The x position for transform
- `--y` : The y position for transform
- `--z-index` : The z-index value
- `--transform-origin` : The transform origin for animations

### Popover.Content
`[data-scope="popover"][data-part="content"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-nested` = popover
- `data-has-nested` = popover
- `data-expanded` = Present when expanded
- `data-placement` = The placement of the content
- `data-side` = The side of the trigger that the content is positioned on
- `--layer-index` : The index of the dismissable in the layer stack
- `--nested-layer-count` : The number of nested popovers

### Popover.Title
`[data-scope="popover"][data-part="title"]`, a `<h2>`

### Popover.Description
`[data-scope="popover"][data-part="description"]`, a `<div>`

### Popover.CloseTrigger
`[data-scope="popover"][data-part="close-trigger"]`, a `<button>`

### Popover.Arrow
`[data-scope="popover"][data-part="arrow"]`, a `<div>`
- `--arrow-size` : The size of the arrow
- `--arrow-size-half` : Half the size of the arrow
- `--arrow-background` : Use this variable to style the arrow background
- `--arrow-offset` : The offset position of the arrow

### Popover.ArrowTip
`[data-scope="popover"][data-part="arrow-tip"]`, a `<div>`

## Props of Popover.Root

- `open` (`boolean`): The controlled open state of the popover
- `modal` (`boolean`, default false): Whether the popover should be modal. When set to `true`: - interaction with outside elements will be disabled - only popover content will be visible to screen readers - scrolling is blocked - focus is trapped within the popover
- `autoFocus` (`boolean`, default true): Whether to automatically set focus on the first focusable content within the popover when opened.
- `closeOnEscape` (`boolean`, default true): Whether to close the popover when the escape key is pressed.
- `closeOnInteractOutside` (`boolean`, default true): Whether to close the popover when the user clicks outside of the popover.
- `positioning` (`PositioningOptions`): The user provided options used to position the popover content
- `restoreFocus` (`boolean`, default true): Whether to restore focus to the element that had focus before the popover was opened.
- `onOpenChange` (`((details: { open: boolean }) => void)`): Function invoked when the popover opens or closes

## Keyboard, built in

- Space: Opens/closes the popover.
- Enter: Opens/closes the popover.
- Tab: Moves focus to the next focusable element within the content.Note: If there are no focusable elements, focus is moved to the next focusable element after the trigger.
- Shift + Tab: Moves focus to the previous focusable element within the contentNote: If there are no focusable elements, focus is moved to the trigger.
- Esc: Closes the popover and moves focus to the trigger.
