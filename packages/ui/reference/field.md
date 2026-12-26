# Field

Connects a native input, textarea or select with its label, description and error.

Page code: `@harpy/ui/page/field`

## Example

```tsx
import { createState } from "@harpy/harpy";
import { Field } from "@harpy/ui";

export default () => {
  const email = createState("");
  return (
    <Field.Root invalid={() => email() !== "" && !email().includes("@")} required>
      <Field.Label>Email</Field.Label>
      <Field.Control type="email" value={email} onInput={({ value }) => email.set(value ?? "")} />
      <Field.Description>We only write when it matters.</Field.Description>
      <Field.ErrorMessage>That does not look like an address.</Field.ErrorMessage>
    </Field.Root>
  );
};
```

## Parts to style

### Field.Root
`[data-scope="field"][data-part="root"]`, a `<div>`
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-required` = Present when required
- `data-readonly` = Present when read-only

### Field.Label
`[data-scope="field"][data-part="label"]`, a `<label>`
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-required` = Present when required
- `data-readonly` = Present when read-only

### Field.Control
`[data-scope="field"][data-part="control"]`, a `<input>`
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-required` = Present when required
- `data-readonly` = Present when read-only

### Field.Description
`[data-scope="field"][data-part="description"]`, a `<div>`
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-required` = Present when required
- `data-readonly` = Present when read-only

### Field.ErrorMessage
`[data-scope="field"][data-part="error-message"]`, a `<div>`
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-required` = Present when required
- `data-readonly` = Present when read-only

## Props of Field.Root

- `invalid` (`boolean`, default false): Shows the ErrorMessage and marks the control.
- `disabled` (`boolean`, default false): Whether the control is disabled.
- `readOnly` (`boolean`, default false): Whether the control can only be read.
- `required` (`boolean`, default false): Whether the control must be filled in.
