# Carousel

Slides that scroll by. The first Item has index 0.

Page code: `@harpy/ui/page/carousel`

## Example

```tsx
import { Carousel } from "@harpy/ui";

const PHOTOS = ["Harbor", "Lighthouse", "Open sea"];

export default () => (
  <Carousel.Root>
    <Carousel.ItemGroup>
      {PHOTOS.map((photo, index) => <Carousel.Item index={index}>{photo}</Carousel.Item>)}
    </Carousel.ItemGroup>
    <Carousel.Control>
      <Carousel.PrevTrigger />
      <Carousel.IndicatorGroup>
        {PHOTOS.map((_, index) => <Carousel.Indicator index={index} />)}
      </Carousel.IndicatorGroup>
      <Carousel.NextTrigger />
      <Carousel.ProgressText />
    </Carousel.Control>
  </Carousel.Root>
);
```

## Parts to style

### Carousel.Root
`[data-scope="carousel"][data-part="root"]`, a `<div>`
- `data-orientation` = The orientation of the carousel
- `--slides-per-page` : The number of slides visible per page
- `--slide-spacing` : The spacing between slides
- `--slide-item-size` : The calculated size of each slide item

### Carousel.Control
`[data-scope="carousel"][data-part="control"]`, a `<div>`
- `data-orientation` = The orientation of the control

### Carousel.PrevTrigger
`[data-scope="carousel"][data-part="prev-trigger"]`, a `<button>`
- `data-orientation` = The orientation of the prevtrigger

### Carousel.NextTrigger
`[data-scope="carousel"][data-part="next-trigger"]`, a `<button>`
- `data-orientation` = The orientation of the nexttrigger

### Carousel.AutoplayTrigger
`[data-scope="carousel"][data-part="autoplay-trigger"]`, a `<button>`
- `data-orientation` = The orientation of the autoplaytrigger
- `data-pressed` = Present when pressed

### Carousel.ItemGroup
`[data-scope="carousel"][data-part="item-group"]`, a `<div>`
- `data-orientation` = The orientation of the item
- `data-dragging` = Present when in the dragging state

### Carousel.Item
`[data-scope="carousel"][data-part="item"]`, a `<div>`. Props: `index`
- `data-index` = The index of the item
- `data-inview` = Present when in viewport
- `data-orientation` = The orientation of the item

### Carousel.IndicatorGroup
`[data-scope="carousel"][data-part="indicator-group"]`, a `<div>`
- `data-orientation` = The orientation of the indicatorgroup

### Carousel.Indicator
`[data-scope="carousel"][data-part="indicator"]`, a `<button>`. Props: `index`
- `data-orientation` = The orientation of the indicator
- `data-index` = The index of the item
- `data-readonly` = Present when read-only
- `data-current` = Present when current

### Carousel.ProgressText
`[data-scope="carousel"][data-part="progress-text"]`, a `<span>`

## Props of Carousel.Root

- `page` (`number`): The controlled page of the carousel.
- `slidesPerPage` (`number`, default 1): The number of slides to show at a time.
- `slidesPerMove` (`number | "auto"`, default "auto"): The number of slides to scroll at a time. When set to `auto`, the number of slides to scroll is determined by the `slidesPerPage` property.
- `spacing` (`string`, default "0px"): The amount of space between items.
- `padding` (`string`): Defines the extra space added around the scrollable area, enabling nearby items to remain partially in view.
- `loop` (`boolean`, default false): Whether the carousel should loop around.
- `autoplay` (`boolean | { delay: number }`, default false): Whether to scroll automatically. The default delay is 4000ms.
- `allowMouseDrag` (`boolean`, default false): Whether to allow scrolling via dragging with mouse
- `autoSize` (`boolean`, default false): Whether to enable variable width slides.
- `snapType` (`"proximity" | "mandatory"`, default "mandatory"): The snap type of the item.
- `orientation` (`"horizontal" | "vertical"`, default "horizontal"): The orientation of the element.
- `onPageChange` (`((details: { page: number; pageSnapPoint: number }) => void)`): Function called when the page changes.
- `onAutoplayStatusChange` (`((details: { type: "autoplay.start" | "autoplay" | "autoplay.stop"; page: number; isPlaying: boolean }) => void)`): Function called when the autoplay status changes.
