# PinInput

A short code with one field per character.

Page code: `@harpy/ui/page/pin-input`

## Example

```tsx
import { createState } from "@harpy/harpy";
import { PinInput } from "@harpy/ui";

export default () => {
  const code = createState("");
  return (
    <PinInput.Root otp onValueComplete={({ valueAsString }) => code.set(valueAsString)}>
      <PinInput.Label>Code</PinInput.Label>
      <PinInput.Control>
        {[0, 1, 2, 3].map(index => <PinInput.Input index={index} />)}
      </PinInput.Control>
      <output>{code}</output>
    </PinInput.Root>
  );
};
```

## Parts to style

### PinInput.Root
`[data-scope="pin-input"][data-part="root"]`, a `<div>`
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-complete` = Present when the pin-input value is complete
- `data-readonly` = Present when read-only

### PinInput.Label
`[data-scope="pin-input"][data-part="label"]`, a `<label>`
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-complete` = Present when the label value is complete
- `data-required` = Present when required
- `data-readonly` = Present when read-only

### PinInput.Control
`[data-scope="pin-input"][data-part="control"]`, a `<div>`

### PinInput.Input
`[data-scope="pin-input"][data-part="input"]`, a `<input>`. Props: `index`
- `data-disabled` = Present when disabled
- `data-complete` = Present when the input value is complete
- `data-filled`
- `data-index` = The index of the item
- `data-invalid` = Present when invalid

## Props of PinInput.Root

- `value` (`string[]`): The controlled value of the the pin input.
- `disabled` (`boolean`): Whether the inputs are disabled
- `invalid` (`boolean`): Whether the pin input is in the invalid state
- `readOnly` (`boolean`): Whether the pin input is in the valid state
- `required` (`boolean`): Whether the pin input is required
- `name` (`string`): The name of the input element. Useful for form submission.
- `form` (`string`): The associate form of the underlying input element.
- `type` (`"alphanumeric" | "numeric" | "alphabetic"`, default "numeric"): The type of value the pin-input should allow
- `otp` (`boolean`): If `true`, the pin input component signals to its fields that they should use `autocomplete="one-time-code"`.
- `mask` (`boolean`): If `true`, the input's value will be masked just like `type=password`
- `placeholder` (`string`, default "○"): The placeholder text for the input
- `blurOnComplete` (`boolean`): Whether to blur the input when the value is complete
- `selectOnFocus` (`boolean`): Whether to select input value when input is focused
- `onValueChange` (`((details: { value: string[]; valueAsString: string }) => void)`): Function called on input change
- `onValueComplete` (`((details: { value: string[]; valueAsString: string }) => void)`): Function called when all inputs have valid values

## Keyboard, built in

- ArrowLeft: Moves focus to the previous input
- ArrowRight: Moves focus to the next input
- Home, ArrowUp, Control + ArrowLeft: Moves focus to the first input
- End, ArrowDown, Control + ArrowRight: Moves focus to the last filled input
- Backspace: Deletes the value in the current input and moves focus to the previous input
- Delete: Deletes the value in the current input
- Control + V: Pastes the value into the input fields
