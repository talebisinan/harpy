# Editable

Text that turns into a field when it is edited.

Page code: `@harpy/ui/page/editable`

## Example

```tsx
import { createState } from "@harpy/harpy";
import { Editable } from "@harpy/ui";

export default () => {
  const title = createState("Trip to Lisbon");
  return (
    <>
      <Editable.Root value={title} onValueCommit={({ value }) => title.set(value)} placeholder="Untitled" activationMode="dblclick">
        <Editable.Label>Title</Editable.Label>
        <Editable.Area>
          <Editable.Input />
          <Editable.Preview />
        </Editable.Area>
        <Editable.Control>
          <Editable.EditTrigger>Rename</Editable.EditTrigger>
          <Editable.SubmitTrigger>Save</Editable.SubmitTrigger>
          <Editable.CancelTrigger>Cancel</Editable.CancelTrigger>
        </Editable.Control>
      </Editable.Root>
      <output>{title}</output>
    </>
  );
};
```

## Parts to style

### Editable.Root
`[data-scope="editable"][data-part="root"]`, a `<div>`

### Editable.Label
`[data-scope="editable"][data-part="label"]`, a `<label>`
- `data-focus` = Present when focused
- `data-invalid` = Present when invalid
- `data-required` = Present when required

### Editable.Area
`[data-scope="editable"][data-part="area"]`, a `<div>`
- `data-focus` = Present when focused
- `data-disabled` = Present when disabled
- `data-placeholder-shown` = Present when placeholder is shown

### Editable.Preview
`[data-scope="editable"][data-part="preview"]`, a `<span>`
- `data-placeholder-shown` = Present when placeholder is shown
- `data-readonly` = Present when read-only
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-autoresize`

### Editable.Input
`[data-scope="editable"][data-part="input"]`, a `<input>`
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-invalid` = Present when invalid
- `data-autoresize`

### Editable.Control
`[data-scope="editable"][data-part="control"]`, a `<div>`

### Editable.EditTrigger
`[data-scope="editable"][data-part="edit-trigger"]`, a `<button>`

### Editable.SubmitTrigger
`[data-scope="editable"][data-part="submit-trigger"]`, a `<button>`

### Editable.CancelTrigger
`[data-scope="editable"][data-part="cancel-trigger"]`, a `<button>`

## Props of Editable.Root

- `value` (`string`): The controlled value of the editable.
- `edit` (`boolean`): Whether the editable is in edit mode.
- `disabled` (`boolean`): Whether the editable is disabled.
- `invalid` (`boolean`): Whether the input's value is invalid.
- `readOnly` (`boolean`): Whether the editable is read-only.
- `required` (`boolean`): Whether the editable is required.
- `name` (`string`): The name attribute of the editable component. Used for form submission.
- `form` (`string`): The associate form of the underlying input.
- `activationMode` (`ActivationMode`, default "focus"): The activation mode for the preview element. - "focus" - Enter edit mode when the preview is focused - "dblclick" - Enter edit mode when the preview is double-clicked - "click" - Enter edit mode when the preview is clicked - "none" - Edit can be triggered programmatically only
- `submitMode` (`SubmitMode`, default "both"): The action that triggers submit in the edit mode: - "enter" - Trigger submit when the enter key is pressed - "blur" - Trigger submit when the editable is blurred - "none" - No action will trigger submit. You need to use the submit button - "both" - Pressing `Enter` and blurring the input will trigger submit
- `selectOnFocus` (`boolean`, default true): Whether to select the text in the input when it is focused.
- `autoResize` (`boolean`): Whether the editable should auto-resize to fit the content.
- `maxLength` (`number`): The maximum number of characters allowed in the editable
- `placeholder` (`string | { edit: string; preview: string }`): The placeholder text for the editable.
- `onValueChange` (`((details: { value: string }) => void)`): Function to call when the value changes.
- `onEditChange` (`((details: { edit: boolean }) => void)`): Function to call when the edit mode changes.
- `onValueCommit` (`((details: { value: string }) => void)`): Function to call when the value is committed.
- `onValueRevert` (`((details: { value: string }) => void)`): Function to call when the value is reverted.

## Keyboard, built in

- Enter: Saves the edited content and exits edit mode.
- Escape: Discards the changes and exits edit mode.
