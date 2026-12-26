# ScrollArea

An area with scrollbars of its own look. Give Viewport a height.

Page code: `@harpy/ui/page/scroll-area`

## Example

```tsx
import { ScrollArea } from "@harpy/ui";

const PORTS = ["Bergen", "Cork", "Gdansk", "Hamburg", "Kiel", "Lisbon", "Malmö", "Oslo", "Porto", "Riga", "Tallinn", "Turku"];

export default () => (
  <ScrollArea.Root>
    <ScrollArea.Viewport style={{ height: "6rem" }}>
      <ScrollArea.Content>
        {PORTS.map(port => <div>{port}</div>)}
      </ScrollArea.Content>
    </ScrollArea.Viewport>
    <ScrollArea.Scrollbar orientation="vertical"><ScrollArea.Thumb /></ScrollArea.Scrollbar>
  </ScrollArea.Root>
);
```

## Parts to style

### ScrollArea.Root
`[data-scope="scroll-area"][data-part="root"]`, a `<div>`
- `data-overflow-x` = Present when the content overflows the x-axis
- `data-overflow-y` = Present when the content overflows the y-axis
- `--corner-width` : The width of the Root
- `--corner-height` : The height of the Root
- `--thumb-width` : The width of the slider thumb
- `--thumb-height` : The height of the slider thumb

### ScrollArea.Viewport
`[data-scope="scroll-area"][data-part="viewport"]`, a `<div>`
- `data-at-top` = Present when scrolled to the top edge
- `data-at-bottom` = Present when scrolled to the bottom edge
- `data-at-left` = Present when scrolled to the left edge
- `data-at-right` = Present when scrolled to the right edge
- `data-overflow-x` = Present when the content overflows the x-axis
- `data-overflow-y` = Present when the content overflows the y-axis
- `--scroll-area-overflow-x-start` : The distance from the horizontal start edge in pixels
- `--scroll-area-overflow-x-end` : The distance from the horizontal end edge in pixels
- `--scroll-area-overflow-y-start` : The distance from the vertical start edge in pixels
- `--scroll-area-overflow-y-end` : The distance from the vertical end edge in pixels

### ScrollArea.Content
`[data-scope="scroll-area"][data-part="content"]`, a `<div>`
- `data-overflow-x` = Present when the content overflows the x-axis
- `data-overflow-y` = Present when the content overflows the y-axis

### ScrollArea.Scrollbar
`[data-scope="scroll-area"][data-part="scrollbar"]`, a `<div>`. Props: `orientation?`
- `data-orientation` = The orientation of the scrollbar
- `data-scrolling` = Present when scrolling
- `data-hover` = Present when hovered
- `data-dragging` = Present when in the dragging state
- `data-overflow-x` = Present when the content overflows the x-axis
- `data-overflow-y` = Present when the content overflows the y-axis

### ScrollArea.Thumb
`[data-scope="scroll-area"][data-part="thumb"]`, a `<div>`
- `data-orientation` = The orientation of the thumb
- `data-hover` = Present when hovered
- `data-dragging` = Present when in the dragging state

### ScrollArea.Corner
`[data-scope="scroll-area"][data-part="corner"]`, a `<div>`
- `data-hover` = Present when hovered
- `data-state` = "hidden" or "visible"
- `data-overflow-x` = Present when the content overflows the x-axis
- `data-overflow-y` = Present when the content overflows the y-axis

## Props of ScrollArea.Root


