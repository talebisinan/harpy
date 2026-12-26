# Checkbox

Turns one choice on or off, or shows a mix with checked="indeterminate".

Page code: `@harpy/ui/page/checkbox`

## Example

```tsx
import { createState } from "@harpy/harpy";
import { Checkbox } from "@harpy/ui";

export default () => {
  const accepted = createState<boolean | "indeterminate">(false);
  return (
    <>
      <Checkbox.Root checked={accepted} onCheckedChange={({ checked }) => accepted.set(checked)} name="terms">
        <Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>
        <Checkbox.Label>I accept the terms</Checkbox.Label>
      </Checkbox.Root>
      <output>{() => (accepted() === true ? "Accepted" : "Not accepted")}</output>
    </>
  );
};
```

## Parts to style

### Checkbox.Root
`[data-scope="checkbox"][data-part="root"]`, a `<label>`
- `data-active` = Present when active or pressed
- `data-focus` = Present when focused
- `data-focus-visible` = Present when focused with keyboard
- `data-readonly` = Present when read-only
- `data-hover` = Present when hovered
- `data-disabled` = Present when disabled
- `data-state` = "indeterminate" or "checked" or "unchecked"
- `data-invalid` = Present when invalid
- `data-required` = Present when required

### Checkbox.Control
`[data-scope="checkbox"][data-part="control"]`, a `<span>`
- `data-active` = Present when active or pressed
- `data-focus` = Present when focused
- `data-focus-visible` = Present when focused with keyboard
- `data-readonly` = Present when read-only
- `data-hover` = Present when hovered
- `data-disabled` = Present when disabled
- `data-state` = "indeterminate" or "checked" or "unchecked"
- `data-invalid` = Present when invalid
- `data-required` = Present when required

### Checkbox.Indicator
`[data-scope="checkbox"][data-part="indicator"]`, a `<span>`
- `data-active` = Present when active or pressed
- `data-focus` = Present when focused
- `data-focus-visible` = Present when focused with keyboard
- `data-readonly` = Present when read-only
- `data-hover` = Present when hovered
- `data-disabled` = Present when disabled
- `data-state` = "indeterminate" or "checked" or "unchecked"
- `data-invalid` = Present when invalid
- `data-required` = Present when required

### Checkbox.Label
`[data-scope="checkbox"][data-part="label"]`, a `<span>`
- `data-active` = Present when active or pressed
- `data-focus` = Present when focused
- `data-focus-visible` = Present when focused with keyboard
- `data-readonly` = Present when read-only
- `data-hover` = Present when hovered
- `data-disabled` = Present when disabled
- `data-state` = "indeterminate" or "checked" or "unchecked"
- `data-invalid` = Present when invalid
- `data-required` = Present when required

## Props of Checkbox.Root

- `checked` (`CheckedState`): The controlled checked state of the checkbox
- `disabled` (`boolean`): Whether the checkbox is disabled
- `invalid` (`boolean`): Whether the checkbox is invalid
- `readOnly` (`boolean`): Whether the checkbox is read-only
- `required` (`boolean`): Whether the checkbox is required
- `name` (`string`): The name of the input field in a checkbox. Useful for form submission.
- `form` (`string`): The id of the form that the checkbox belongs to.
- `value` (`string`, default "on"): The value of checkbox input. Useful for form submission.
- `onCheckedChange` (`((details: { checked: CheckedState }) => void)`): The callback invoked when the checked state changes.

## Keyboard, built in

- Space: Toggle the checkbox
