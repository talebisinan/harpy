# Slider

One or several numbers on a line. The value is a list with one number per Thumb.

Page code: `@harpy/ui/page/slider`

## Example

```tsx
import { Slider } from "@harpy/ui";

export default () => (
  <Slider.Root value={[30]} min={0} max={100} step={10}>
    <Slider.Label>Volume</Slider.Label>
    <Slider.ValueText />
    <Slider.Control>
      <Slider.Track><Slider.Range /></Slider.Track>
      <Slider.Thumb index={0} />
    </Slider.Control>
  </Slider.Root>
);
```

## Parts to style

### Slider.Root
`[data-scope="slider"][data-part="root"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the slider
- `data-dragging` = Present when in the dragging state
- `data-invalid` = Present when invalid
- `data-focus` = Present when focused
- `--slider-thumb-width` : The thumb width of the slider
- `--slider-thumb-height` : The thumb height of the slider
- `--slider-thumb-transform` : The thumb transform of the slider
- `--slider-range-start` : The range start of the slider
- `--slider-range-end` : The range end of the slider
- `--translate-x` : The horizontal translation value
- `--translate-y` : The vertical translation value

### Slider.Label
`[data-scope="slider"][data-part="label"]`, a `<label>`
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the label
- `data-invalid` = Present when invalid
- `data-dragging` = Present when in the dragging state
- `data-focus` = Present when focused

### Slider.ValueText
`[data-scope="slider"][data-part="value-text"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the valuetext
- `data-invalid` = Present when invalid
- `data-focus` = Present when focused

### Slider.Control
`[data-scope="slider"][data-part="control"]`, a `<div>`
- `data-dragging` = Present when in the dragging state
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the control
- `data-invalid` = Present when invalid
- `data-focus` = Present when focused

### Slider.Track
`[data-scope="slider"][data-part="track"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-dragging` = Present when in the dragging state
- `data-orientation` = The orientation of the track
- `data-focus` = Present when focused

### Slider.Range
`[data-scope="slider"][data-part="range"]`, a `<div>`
- `data-dragging` = Present when in the dragging state
- `data-focus` = Present when focused
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the range

### Slider.Thumb
`[data-scope="slider"][data-part="thumb"]`, a `<div>`. Props: `index`
- `data-index` = The index of the item
- `data-name`
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the thumb
- `data-focus` = Present when focused
- `data-dragging` = Present when in the dragging state

## Props of Slider.Root

- `value` (`number[]`): The controlled value of the slider
- `min` (`number`, default 0): The minimum value of the slider
- `max` (`number`, default 100): The maximum value of the slider
- `step` (`number`, default 1): The step value of the slider
- `largeStep` (`number`, default 10 * step): The step value of the slider when the `Shift` key is held, or the `PageUp`/`PageDown` keys are used.
- `minStepsBetweenThumbs` (`number`, default 0): The minimum permitted steps between multiple thumbs. `minStepsBetweenThumbs` * `step` should reflect the gap between the thumbs. - `step: 1` and `minStepsBetweenThumbs: 10` => gap is `10` - `step: 10` and `minStepsBetweenThumbs: 2` => gap is `20`
- `orientation` (`"vertical" | "horizontal"`, default "horizontal"): The orientation of the slider
- `origin` (`"start" | "center" | "end"`, default "start"): The origin of the slider range. The track is filled from the origin to the thumb for single values. - "start": Useful when the value represents an absolute value - "center": Useful when the value represents an offset (relative) - "end": Useful when the value represents an offset from the end
- `disabled` (`boolean`): Whether the slider is disabled
- `readOnly` (`boolean`): Whether the slider is read-only
- `invalid` (`boolean`): Whether the slider is invalid
- `name` (`string`): The name associated with each slider thumb (when used in a form)
- `form` (`string`): The associate form of the underlying input element.
- `onValueChange` (`((details: { value: number[] }) => void)`): Function invoked when the value of the slider changes
- `onValueChangeEnd` (`((details: { value: number[] }) => void)`): Function invoked when the slider value change is done

## Keyboard, built in

- ArrowRight: Increments the slider based on defined step
- ArrowLeft: Decrements the slider based on defined step
- ArrowUp: Increases the value by the step amount.
- ArrowDown: Decreases the value by the step amount.
- PageUp: Increases the value by the largeStep amount.
- PageDown: Decreases the value by the largeStep amount.
- Shift + ArrowUp: Increases the value by the largeStep amount.
- Shift + ArrowDown: Decreases the value by the largeStep amount.
- Home: Sets the value to its minimum.
- End: Sets the value to its maximum.
