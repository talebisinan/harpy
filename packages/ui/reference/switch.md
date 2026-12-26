# Switch

Turns a setting on or off at once.

Page code: `@harpy/ui/page/switch`

## Example

```tsx
import { Switch } from "@harpy/ui";

export default () => (
  <Switch.Root checked>
    <Switch.Control><Switch.Thumb /></Switch.Control>
    <Switch.Label>Notifications</Switch.Label>
  </Switch.Root>
);
```

```tsx
import { Stack, Switch, Text } from "@harpy/ui";

/** The label on one side, the switch on the other. */
export default () => (
  <Switch.Root checked data-variant="row">
    <Switch.Control><Switch.Thumb /></Switch.Control>
    <Switch.Label>
      <Stack gap="none">
        <Text weight="bold">Gift wrapping</Text>
        <Text size="small" tone="muted">With a card, for free.</Text>
      </Stack>
    </Switch.Label>
  </Switch.Root>
);
```

## With the default style

- `data-variant="row"` : the label on one side, the switch on the other

## Parts to style

### Switch.Root
`[data-scope="switch"][data-part="root"]`, a `<label>`
- `data-active` = Present when active or pressed
- `data-focus` = Present when focused
- `data-focus-visible` = Present when focused with keyboard
- `data-readonly` = Present when read-only
- `data-hover` = Present when hovered
- `data-disabled` = Present when disabled
- `data-state` = "checked" or "unchecked"
- `data-invalid` = Present when invalid
- `data-required` = Present when required

### Switch.Control
`[data-scope="switch"][data-part="control"]`, a `<span>`
- `data-active` = Present when active or pressed
- `data-focus` = Present when focused
- `data-focus-visible` = Present when focused with keyboard
- `data-readonly` = Present when read-only
- `data-hover` = Present when hovered
- `data-disabled` = Present when disabled
- `data-state` = "checked" or "unchecked"
- `data-invalid` = Present when invalid
- `data-required` = Present when required

### Switch.Thumb
`[data-scope="switch"][data-part="thumb"]`, a `<span>`
- `data-active` = Present when active or pressed
- `data-focus` = Present when focused
- `data-focus-visible` = Present when focused with keyboard
- `data-readonly` = Present when read-only
- `data-hover` = Present when hovered
- `data-disabled` = Present when disabled
- `data-state` = "checked" or "unchecked"
- `data-invalid` = Present when invalid
- `data-required` = Present when required

### Switch.Label
`[data-scope="switch"][data-part="label"]`, a `<span>`
- `data-active` = Present when active or pressed
- `data-focus` = Present when focused
- `data-focus-visible` = Present when focused with keyboard
- `data-readonly` = Present when read-only
- `data-hover` = Present when hovered
- `data-disabled` = Present when disabled
- `data-state` = "checked" or "unchecked"
- `data-invalid` = Present when invalid
- `data-required` = Present when required

## Props of Switch.Root

- `checked` (`boolean`): The controlled checked state of the switch
- `disabled` (`boolean`): Whether the switch is disabled.
- `invalid` (`boolean`): If `true`, the switch is marked as invalid.
- `readOnly` (`boolean`): Whether the switch is read-only
- `required` (`boolean`): If `true`, the switch input is marked as required,
- `name` (`string`): The name of the input field in a switch (Useful for form submission).
- `form` (`string`): The id of the form that the switch belongs to
- `value` (`string | number`, default "on"): The value of switch input. Useful for form submission.
- `onCheckedChange` (`((details: { checked: boolean }) => void)`): Function to call when the switch is clicked.

## Keyboard, built in

- Space, Enter: Toggle the switch
