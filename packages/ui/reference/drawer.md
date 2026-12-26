# Drawer

A panel that slides in from an edge and can be swiped away.

Page code: `@harpy/ui/page/drawer`

## Example

```tsx
import { Drawer } from "@harpy/ui";

export default () => (
  <Drawer.Root>
    <Drawer.Trigger>Filters</Drawer.Trigger>
    <Drawer.Backdrop />
    <Drawer.Positioner>
      <Drawer.Content>
        <Drawer.Grabber><Drawer.GrabberIndicator /></Drawer.Grabber>
        <Drawer.Title>Filters</Drawer.Title>
        <Drawer.Description>Choose what to show.</Drawer.Description>
        <Drawer.CloseTrigger>Done</Drawer.CloseTrigger>
      </Drawer.Content>
    </Drawer.Positioner>
  </Drawer.Root>
);
```

## Parts to style

### Drawer.Trigger
`[data-scope="drawer"][data-part="trigger"]`, a `<button>`
- `data-value` = The value of the item
- `data-state` = "open" or "closed"
- `data-current` = Present when current

### Drawer.Backdrop
`[data-scope="drawer"][data-part="backdrop"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-swiping`
- `--drawer-swipe-progress` : The drawer swipe progress value for the Backdrop
- `--drawer-swipe-strength` : The drawer swipe strength value for the Backdrop
- `--layer-index` : The index of the dismissable in the layer stack

### Drawer.Positioner
`[data-scope="drawer"][data-part="positioner"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-swipe-direction`

### Drawer.Content
`[data-scope="drawer"][data-part="content"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-expanded` = Present when expanded
- `data-swipe-direction`
- `data-swiping`
- `data-dragging` = Present when in the dragging state
- `data-nested-drawer-open`
- `data-nested-drawer-swiping`
- `--drawer-translate` : The drawer translate value for the Content
- `--drawer-translate-x` : The drawer translate x value for the Content
- `--drawer-translate-y` : The drawer translate y value for the Content
- `--drawer-snap-point-offset-x` : The offset position for drawer snap point
- `--drawer-snap-point-offset-y` : The offset position for drawer snap point
- `--drawer-swipe-movement-x` : The drawer swipe movement x value for the Content
- `--drawer-swipe-movement-y` : The drawer swipe movement y value for the Content
- `--drawer-swipe-strength` : The drawer swipe strength value for the Content
- `--nested-drawers` : The nested drawers value for the Content
- `--drawer-height` : The height of the Content
- `--drawer-frontmost-height` : The height of the Content
- `--layer-index` : The index of the dismissable in the layer stack
- `--nested-layer-count` : The number of nested drawers

### Drawer.Title
`[data-scope="drawer"][data-part="title"]`, a `<h2>`

### Drawer.Description
`[data-scope="drawer"][data-part="description"]`, a `<div>`

### Drawer.CloseTrigger
`[data-scope="drawer"][data-part="close-trigger"]`, a `<button>`

### Drawer.Grabber
`[data-scope="drawer"][data-part="grabber"]`, a `<div>`

### Drawer.GrabberIndicator
`[data-scope="drawer"][data-part="grabber-indicator"]`, a `<div>`

## Props of Drawer.Root

- `open` (`boolean`): Whether the drawer is open.
- `swipeDirection` (`SwipeDirection`, default "down"): The direction in which the drawer can be swiped.
- `modal` (`boolean`, default true): Whether to prevent pointer interaction outside the element and hide all content below it.
- `closeOnEscape` (`boolean`, default true): Whether to close the drawer when the escape key is pressed.
- `closeOnInteractOutside` (`boolean`, default true): Whether to close the drawer when the outside is clicked.
- `preventScroll` (`boolean`, default true): Whether to prevent scrolling behind the sheet when it's opened
- `trapFocus` (`boolean`, default true): Whether to trap focus inside the sheet when it's opened.
- `restoreFocus` (`boolean`, default true): Whether to restore focus to the element that had focus before the sheet was opened.
- `onOpenChange` (`((details: { open: boolean }) => void)`): Function called when the open state changes.
