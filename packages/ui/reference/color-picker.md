# ColorPicker

A color chosen in an area, with sliders, by typing or from swatches. A Swatch without a value shows the chosen color.

Page code: `@harpy/ui/page/color-picker`

## Example

```tsx
import { createState } from "@harpy/harpy";
import { ColorPicker } from "@harpy/ui";

export default () => {
  const color = createState("#2255cc");
  return (
    <>
      <ColorPicker.Root value={color} onValueChange={({ value }) => color.set(value)} name="accent">
        <ColorPicker.Label>Accent</ColorPicker.Label>
        <ColorPicker.Control>
          <ColorPicker.Trigger><ColorPicker.Swatch /> Choose a color</ColorPicker.Trigger>
          <ColorPicker.ChannelInput channel="hex" />
        </ColorPicker.Control>
        <ColorPicker.Positioner>
          <ColorPicker.Content>
            <ColorPicker.Area><ColorPicker.AreaBackground /><ColorPicker.AreaThumb /></ColorPicker.Area>
            <ColorPicker.ChannelSlider channel="hue">
              <ColorPicker.ChannelSliderTrack><ColorPicker.ChannelSliderThumb /></ColorPicker.ChannelSliderTrack>
            </ColorPicker.ChannelSlider>
            <ColorPicker.ChannelSlider channel="alpha">
              <ColorPicker.TransparencyGrid />
              <ColorPicker.ChannelSliderTrack><ColorPicker.ChannelSliderThumb /></ColorPicker.ChannelSliderTrack>
            </ColorPicker.ChannelSlider>
            <ColorPicker.SwatchGroup>
              {["#c0392b", "#27ae60"].map(value => (
                <ColorPicker.SwatchTrigger value={value}>
                  <ColorPicker.Swatch /> <ColorPicker.SwatchIndicator />
                </ColorPicker.SwatchTrigger>
              ))}
            </ColorPicker.SwatchGroup>
          </ColorPicker.Content>
        </ColorPicker.Positioner>
      </ColorPicker.Root>
      <output>{color}</output>
    </>
  );
};
```

## Parts to style

### ColorPicker.Root
`[data-scope="color-picker"][data-part="root"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-invalid` = Present when invalid
- `--value` : The current value

### ColorPicker.Label
`[data-scope="color-picker"][data-part="label"]`, a `<label>`
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-invalid` = Present when invalid
- `data-required` = Present when required
- `data-focus` = Present when focused

### ColorPicker.Control
`[data-scope="color-picker"][data-part="control"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-invalid` = Present when invalid
- `data-state` = "open" or "closed"
- `data-focus` = Present when focused

### ColorPicker.Trigger
`[data-scope="color-picker"][data-part="trigger"]`, a `<button>`
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-invalid` = Present when invalid
- `data-placement` = The placement of the trigger
- `data-side` = The side of the trigger that the trigger is positioned on
- `data-state` = "open" or "closed"
- `data-focus` = Present when focused

### ColorPicker.ValueText
`[data-scope="color-picker"][data-part="value-text"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-focus` = Present when focused

### ColorPicker.Positioner
`[data-scope="color-picker"][data-part="positioner"]`, a `<div>`
- `--reference-width` : The width of the reference element
- `--reference-height` : The height of the root
- `--available-width` : The available width in viewport
- `--available-height` : The available height in viewport
- `--x` : The x position for transform
- `--y` : The y position for transform
- `--z-index` : The z-index value
- `--transform-origin` : The transform origin for animations

### ColorPicker.Content
`[data-scope="color-picker"][data-part="content"]`, a `<div>`
- `data-placement` = The placement of the content
- `data-nested` = popover
- `data-has-nested` = popover
- `data-side` = The side of the trigger that the content is positioned on
- `data-state` = "open" or "closed"
- `--layer-index` : The index of the dismissable in the layer stack
- `--nested-layer-count` : The number of nested color-pickers

### ColorPicker.Area
`[data-scope="color-picker"][data-part="area"]`, a `<div>`
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only

### ColorPicker.AreaBackground
`[data-scope="color-picker"][data-part="area-background"]`, a `<div>`
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only

### ColorPicker.AreaThumb
`[data-scope="color-picker"][data-part="area-thumb"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only
- `--color` : The text color

### ColorPicker.ChannelSlider
`[data-scope="color-picker"][data-part="channel-slider"]`, a `<div>`. Props: `channel`, `orientation?`
- `data-channel` = The color channel of the channelslider
- `data-orientation` = The orientation of the channelslider

### ColorPicker.ChannelSliderLabel
`[data-scope="color-picker"][data-part="channel-slider-label"]`, a `<span>`
- `data-channel` = The color channel of the channelsliderlabel

### ColorPicker.ChannelSliderValueText
`[data-scope="color-picker"][data-part="channel-slider-value-text"]`, a `<span>`
- `data-channel` = The color channel of the channelslidervaluetext

### ColorPicker.ChannelSliderTrack
`[data-scope="color-picker"][data-part="channel-slider-track"]`, a `<div>`
- `data-channel` = The color channel of the channelslidertrack
- `data-orientation` = The orientation of the channelslidertrack

### ColorPicker.ChannelSliderThumb
`[data-scope="color-picker"][data-part="channel-slider-thumb"]`, a `<div>`
- `data-channel` = The color channel of the channelsliderthumb
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the channelsliderthumb

### ColorPicker.ChannelInput
`[data-scope="color-picker"][data-part="channel-input"]`, a `<input>`. Props: `channel`
- `data-channel` = The color channel of the channelinput
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only

### ColorPicker.TransparencyGrid
`[data-scope="color-picker"][data-part="transparency-grid"]`, a `<div>`
- `--size` : The size (width and height) of the element

### ColorPicker.SwatchGroup
`[data-scope="color-picker"][data-part="swatch-group"]`, a `<div>`

### ColorPicker.SwatchTrigger
`[data-scope="color-picker"][data-part="swatch-trigger"]`, a `<button>`. Props: `value`, `disabled?`
- `data-state` = "checked" or "unchecked"
- `data-value` = The value of the item
- `data-disabled` = Present when disabled
- `--color` : The text color

### ColorPicker.Swatch
`[data-scope="color-picker"][data-part="swatch"]`, a `<span>`. Props: `value?`
- `data-state` = "checked" or "unchecked"
- `data-value` = The value of the item
- `--color` : The text color

### ColorPicker.SwatchIndicator
`[data-scope="color-picker"][data-part="swatch-indicator"]`, a `<span>`

### ColorPicker.EyeDropperTrigger
`[data-scope="color-picker"][data-part="eye-dropper-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only

### ColorPicker.FormatTrigger
`[data-scope="color-picker"][data-part="format-trigger"]`, a `<button>`

### ColorPicker.FormatSelect
`[data-scope="color-picker"][data-part="format-select"]`, a `<select>`

## Props of ColorPicker.Root

- `value` (`string`): The color. Takes any CSS color and reports hex, with two more digits if it is not opaque.
- `open` (`boolean`): The controlled open state of the color picker
- `format` (`ColorFormat`): The controlled color format to use
- `disabled` (`boolean`): Whether the color picker is disabled
- `invalid` (`boolean`): Whether the color picker is invalid
- `readOnly` (`boolean`): Whether the color picker is read-only
- `required` (`boolean`): Whether the color picker is required
- `name` (`string`): The name for the form input
- `closeOnSelect` (`boolean`, default false): Whether to close the color picker when a swatch is selected
- `openAutoFocus` (`boolean`, default true): Whether to auto focus the color picker when it is opened
- `inline` (`boolean`): Whether to render the color picker inline
- `positioning` (`PositioningOptions`): The positioning options for the color picker
- `onValueChange` (`(details: { value: string; valueAsString: string }) => void`): Called while the color changes. valueAsString is in the chosen format.
- `onOpenChange` (`(details: { open: boolean; value: string }) => void`): Called when it opens or closes.
- `onFormatChange` (`((details: { format: ColorFormat }) => void)`): Function called when the color format changes
- `onValueChangeEnd` (`(details: { value: string; valueAsString: string }) => void`): Called when the person lets go. Use it for anything expensive.

## Keyboard, built in

- Enter: When focus is on the trigger, opens the color pickerWhen focus is on a trigger of a swatch, selects the color (and closes the color picker)When focus is on the input or channel inputs, selects the color
- ArrowLeft: When focus is on the color area, decreases the hue value of the colorWhen focus is on the channel sliders, decreases the value of the channel
- ArrowRight: When focus is on the color area, increases the hue value of the colorWhen focus is on the channel sliders, increases the value of the channel
- ArrowUp: When focus is on the color area, increases the saturation value of the colorWhen focus is on the channel sliders, increases the value of the channel
- ArrowDown: When focus is on the color area, decreases the saturation value of the colorWhen focus is on the channel sliders, decreases the value of the channel
- Esc: Closes the color picker and moves focus to the trigger
