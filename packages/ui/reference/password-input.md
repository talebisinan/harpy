# PasswordInput

A password with a button that shows it.

Page code: `@harpy/ui/page/password-input`

## Example

```tsx
import { PasswordInput } from "@harpy/ui";

export default () => (
  <PasswordInput.Root autoComplete="current-password">
    <PasswordInput.Label>Password</PasswordInput.Label>
    <PasswordInput.Control>
      <PasswordInput.Input />
      <PasswordInput.VisibilityTrigger>Show</PasswordInput.VisibilityTrigger>
    </PasswordInput.Control>
  </PasswordInput.Root>
);
```

## Parts to style

### PasswordInput.Root
`[data-scope="password-input"][data-part="root"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only

### PasswordInput.Label
`[data-scope="password-input"][data-part="label"]`, a `<label>`
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only
- `data-required` = Present when required

### PasswordInput.Control
`[data-scope="password-input"][data-part="control"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only

### PasswordInput.Input
`[data-scope="password-input"][data-part="input"]`, a `<input>`
- `data-state` = "visible" or "hidden"
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only

### PasswordInput.VisibilityTrigger
`[data-scope="password-input"][data-part="visibility-trigger"]`, a `<button>`
- `data-readonly` = Present when read-only
- `data-disabled` = Present when disabled
- `data-state` = "visible" or "hidden"

### PasswordInput.Indicator
`[data-scope="password-input"][data-part="indicator"]`, a `<span>`
- `data-state` = "visible" or "hidden"
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only

## Props of PasswordInput.Root

- `visible` (`boolean`): Whether the password input is visible.
- `disabled` (`boolean`): Whether the password input is disabled.
- `invalid` (`boolean`): The invalid state of the password input.
- `readOnly` (`boolean`): Whether the password input is read only.
- `required` (`boolean`): Whether the password input is required.
- `name` (`string`): The name of the password input.
- `autoComplete` (`"current-password" | "new-password"`, default "current-password"): The autocomplete attribute for the password input.
- `onVisibilityChange` (`((details: { visible: boolean }) => void)`): Function called when the visibility changes.
