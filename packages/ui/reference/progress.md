# Progress

How far something is. A value of null means that nobody knows.

Page code: `@harpy/ui/page/progress`

## Example

```tsx
import { Progress } from "@harpy/ui";

export default () => (
  <Progress.Root value={40}>
    <Progress.Label>Upload</Progress.Label>
    <Progress.ValueText />
    <Progress.Track><Progress.Range /></Progress.Track>
  </Progress.Root>
);
```

## With the default style

- `data-size="small" | "large"` : a thinner or thicker bar
- `data-tone` : the color of a meaning, such as `danger`

## Parts to style

### Progress.Root
`[data-scope="progress"][data-part="root"]`, a `<div>`
- `data-value` = The value of the item
- `data-state`
- `data-orientation` = The orientation of the progress
- `--percent` : The percent value for the root
- `--radius` : The border radius value
- `--circumference` : The circumference value for the root
- `--offset` : The offset position of the element

### Progress.Label
`[data-scope="progress"][data-part="label"]`, a `<span>`
- `data-orientation` = The orientation of the label

### Progress.ValueText
`[data-scope="progress"][data-part="value-text"]`, a `<span>`

### Progress.Track
`[data-scope="progress"][data-part="track"]`, a `<div>`
- `data-state` = "indeterminate" or "loading" or "complete"
- `data-orientation` = "horizontal" or "vertical"

### Progress.Range
`[data-scope="progress"][data-part="range"]`, a `<div>`
- `data-orientation` = The orientation of the range
- `data-state`

## Props of Progress.Root

- `value` (`number | null`): The controlled value of the progress bar.
- `min` (`number`, default 0): The minimum allowed value of the progress bar.
- `max` (`number`, default 100): The maximum allowed value of the progress bar.
- `orientation` (`"horizontal" | "vertical"`, default "horizontal"): The orientation of the element.
- `formatOptions` (`Intl.NumberFormatOptions`, default { style: "percent" }): The options to use for formatting the value.
- `locale` (`string`, default "en-US"): The locale to use for formatting the value.
- `onValueChange` (`((details: { value: number | null }) => void)`): Callback fired when the value changes.
