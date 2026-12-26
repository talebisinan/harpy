# Splitter

Panels with handles between them. A ResizeTrigger names its neighbors, such as id="list:details".

Page code: `@harpy/ui/page/splitter`

## Example

```tsx
import { Splitter } from "@harpy/ui";

export default () => (
  <Splitter.Root panels={[{ id: "list", minSize: 20 }, { id: "details", minSize: 20 }]} size={[40, 60]}>
    <Splitter.Panel id="list">List</Splitter.Panel>
    <Splitter.ResizeTrigger id="list:details" aria-label="Resize the list" />
    <Splitter.Panel id="details">Details</Splitter.Panel>
  </Splitter.Root>
);
```

## Parts to style

### Splitter.Root
`[data-scope="splitter"][data-part="root"]`, a `<div>`
- `data-orientation` = The orientation of the splitter
- `data-dragging` = Present when in the dragging state

### Splitter.Panel
`[data-scope="splitter"][data-part="panel"]`, a `<div>`. Props: `id`
- `data-orientation` = The orientation of the panel
- `data-dragging` = Present when in the dragging state
- `data-id`
- `data-index` = The index of the item

### Splitter.ResizeTrigger
`[data-scope="splitter"][data-part="resize-trigger"]`, a `<div>`. Props: `id`, `disabled?`
- `data-id`
- `data-orientation` = The orientation of the resizetrigger
- `data-focus` = Present when focused
- `data-dragging` = Present when in the dragging state
- `data-disabled` = Present when disabled

### Splitter.ResizeTriggerIndicator
`[data-scope="splitter"][data-part="resize-trigger-indicator"]`, a `<div>`

## Props of Splitter.Root

- `size` (`PanelSize[]`): The controlled size data of the panels
- `panels` (`PanelData[]`): The size constraints of the panels.
- `orientation` (`"horizontal" | "vertical"`, default "horizontal"): The orientation of the splitter. Can be `horizontal` or `vertical`
- `keyboardResizeBy` (`number | null`): The number of pixels to resize the panel by when the keyboard is used.
- `onResize` (`((details: { size: number[]; resizeTriggerId: string | null; layout: string; expandToSizes: Record<string, number> }) => void)`): Function called when the splitter is resized.
- `onResizeEnd` (`((details: { size: number[]; resizeTriggerId: string | null }) => void)`): Function called when the splitter resize ends.
