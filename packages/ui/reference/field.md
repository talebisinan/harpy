# Field

Connects a control with its label, description and error: a native input, textarea or select as Control, or another component such as Select.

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

```tsx
import { createState, For } from "@harpy/harpy";
import { Button, Combobox, Field, NumberInput, Row, Stack } from "@harpy/ui";

const COUNTRIES = [{ code: "de", name: "Germany" }, { code: "fr", name: "France" }, { code: "no", name: "Norway" }];

/** Other components in a Field and in a form, which gets the code and the plain number instead of what people read. */
export default () => {
  const sent = createState("");
  return (
    <form onSubmit={({ formData }) => sent.set(JSON.stringify(formData))}>
      <Stack gap="medium">
        <Field.Root required>
          <Field.Label>Country</Field.Label>
          <Combobox.Root name="country" formValue="value" openOnClick>
            <Combobox.Control>
              <Combobox.Input placeholder="Type to search" />
              <Combobox.Trigger aria-label="Show countries" />
            </Combobox.Control>
            <Combobox.Positioner>
              <Combobox.Content>
                <For each={COUNTRIES} key={({ code }) => code}>
                  {country => (
                    <Combobox.Item value={country().code}><Combobox.ItemText>{() => country().name}</Combobox.ItemText></Combobox.Item>
                  )}
                </For>
              </Combobox.Content>
            </Combobox.Positioner>
          </Combobox.Root>
          <Field.Description>The form gets a code such as "de".</Field.Description>
        </Field.Root>
        <Field.Root>
          <Field.Label>Budget</Field.Label>
          <NumberInput.Root name="budget" value="1234.5" valueFormat="number" locale="de-DE" formatOptions={{ style: "currency", currency: "EUR" }}>
            <NumberInput.Control>
              <NumberInput.DecrementTrigger /><NumberInput.Input style="width: 7rem" /><NumberInput.IncrementTrigger />
            </NumberInput.Control>
          </NumberInput.Root>
        </Field.Root>
        <Row><Button type="submit" variant="primary">Send</Button><Button type="reset">Start again</Button></Row>
      </Stack>
      <output>{sent}</output>
    </form>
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

- `invalid` (`boolean`, default false): Shows the ErrorMessage and marks the control. Like the next three, it also counts for a component inside, such as a Select, unless that has an option of its own.
- `disabled` (`boolean`, default false): Whether the control is disabled.
- `readOnly` (`boolean`, default false): Whether the control can only be read.
- `required` (`boolean`, default false): Whether the control must be filled in.
