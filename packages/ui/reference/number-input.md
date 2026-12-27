# NumberInput

A number that can be typed, stepped or dragged. Its value is a string, so that unfinished input survives.

Page code: `@harpy/ui/page/number-input`

## Example

```tsx
import { NumberInput } from "@harpy/ui";

export default () => (
  <NumberInput.Root value="2" min={0} max={10}>
    <NumberInput.Label>Tickets</NumberInput.Label>
    <NumberInput.Control>
      <NumberInput.DecrementTrigger />
      <NumberInput.Input />
      <NumberInput.IncrementTrigger />
    </NumberInput.Control>
  </NumberInput.Root>
);
```

```tsx
import { NumberInput } from "@harpy/ui";

/** The label on one side, the number on the other. */
export default () => (
  <NumberInput.Root value="2" min={0} max={9} data-variant="row">
    <NumberInput.Label>Guests</NumberInput.Label>
    <NumberInput.Control>
      <NumberInput.DecrementTrigger /><NumberInput.Input /><NumberInput.IncrementTrigger />
    </NumberInput.Control>
  </NumberInput.Root>
);
```

## With the default style

- `data-variant="row"` : the label on one side, the number on the other

## Parts to style

### NumberInput.Root
`[data-scope="number-input"][data-part="root"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-focus` = Present when focused
- `data-invalid` = Present when invalid
- `data-scrubbing`

### NumberInput.Label
`[data-scope="number-input"][data-part="label"]`, a `<label>`
- `data-disabled` = Present when disabled
- `data-focus` = Present when focused
- `data-invalid` = Present when invalid
- `data-required` = Present when required
- `data-scrubbing`

### NumberInput.Control
`[data-scope="number-input"][data-part="control"]`, a `<div>`
- `data-focus` = Present when focused
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-scrubbing`

### NumberInput.Input
`[data-scope="number-input"][data-part="input"]`, a `<input>`
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-scrubbing`

### NumberInput.DecrementTrigger
`[data-scope="number-input"][data-part="decrement-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled
- `data-scrubbing`

### NumberInput.IncrementTrigger
`[data-scope="number-input"][data-part="increment-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled
- `data-scrubbing`

### NumberInput.Scrubber
`[data-scope="number-input"][data-part="scrubber"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-scrubbing`

## Props of NumberInput.Root

- `value` (`string`): The controlled value of the input
- `disabled` (`boolean`): Whether the number input is disabled.
- `invalid` (`boolean`): Whether the number input value is invalid.
- `readOnly` (`boolean`): Whether the number input is readonly
- `required` (`boolean`): Whether the number input is required
- `name` (`string`): The name attribute of the number input. Useful for form submission.
- `form` (`string`): The associate form of the input element.
- `min` (`number`, default Number.MIN_SAFE_INTEGER): The minimum value of the number input
- `max` (`number`, default Number.MAX_SAFE_INTEGER): The maximum value of the number input
- `step` (`number`, default 1): The amount to increment or decrement the value by
- `largeStep` (`number`, default 10 * step): The amount to increment or decrement the value by when the `Shift` key is held.
- `smallStep` (`number`, default step / 10): The amount to increment or decrement the value by when the `Alt` key is held.
- `allowMouseWheel` (`boolean`): Whether to allow mouse wheel to change the value
- `clampValueOnBlur` (`boolean`, default true): Whether to clamp the value when the input loses focus (blur)
- `allowOverflow` (`boolean`, default true): Whether to allow the value overflow the min/max range
- `formatOptions` (`Intl.NumberFormatOptions`): The options to pass to the `Intl.NumberFormat` constructor
- `locale` (`string`, default "en-US"): The current locale. Based on the BCP 47 definition.
- `valueFormat` (`"text" | "number"`, default "text"): How value, the handlers and a form write the number. "text" is what the field shows, such as "1.234,50 €", so a start value is read as people write it in that locale. "number" is a plain number such as "1234.5", whatever locale and formatOptions make of it on the screen. Use it whenever a program reads the number. To show numbers as in the locale without any other wish, set formatOptions to {}.
- `onValueChange` (`((details: { value: string; valueAsNumber: number }) => void)`): Function invoked when the value changes
- `onValueInvalid` (`((details: { reason: ValidityState }) => void)`): Function invoked when the value overflows or underflows the min/max range
- `onValueCommit` (`((details: { value: string; valueAsNumber: number }) => void)`): Function invoked when the value is committed (when the input is blurred or the Enter key is pressed)

## Keyboard, built in

- ArrowUp: Increments the value of the number input by a predefined step.
- ArrowDown: Decrements the value of the number input by a predefined step.
- Shift + ArrowUp: Increments the value of the number input by the `largeStep` amount.
- Shift + ArrowDown: Decrements the value of the number input by the `largeStep` amount.
- Alt + ArrowUp: Increments the value of the number input by the `smallStep` amount.
- Alt + ArrowDown: Decrements the value of the number input by the `smallStep` amount.
- Home: Sets the value of the number input to its minimum allowed value.
- End: Sets the value of the number input to its maximum allowed value.
- Enter: Submits the value entered in the number input.
