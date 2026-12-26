# TagsInput

A list of short texts. Render one Item per entry of value with For.

Page code: `@harpy/ui/page/tags-input`

## Example

```tsx
import { createState, For } from "@harpy/harpy";
import { TagsInput } from "@harpy/ui";

export default () => {
  const tags = createState(["red", "green"]);
  return (
    <TagsInput.Root value={tags} onValueChange={({ value }) => tags.set(value)}>
      <TagsInput.Label>Colors</TagsInput.Label>
      <TagsInput.Control>
        <For each={tags} key={tag => tag}>
          {(tag, index) => (
            <TagsInput.Item index={index} value={tag}>
              <TagsInput.ItemPreview>
                <TagsInput.ItemText>{tag}</TagsInput.ItemText>
                <TagsInput.ItemDeleteTrigger />
              </TagsInput.ItemPreview>
              <TagsInput.ItemInput />
            </TagsInput.Item>
          )}
        </For>
        <TagsInput.Input placeholder="Add a color" />
      </TagsInput.Control>
    </TagsInput.Root>
  );
};
```

## Parts to style

### TagsInput.Root
`[data-scope="tags-input"][data-part="root"]`, a `<div>`
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only
- `data-disabled` = Present when disabled
- `data-focus` = Present when focused
- `data-empty` = Present when the content is empty

### TagsInput.Label
`[data-scope="tags-input"][data-part="label"]`, a `<label>`
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only
- `data-required` = Present when required

### TagsInput.Control
`[data-scope="tags-input"][data-part="control"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-invalid` = Present when invalid
- `data-focus` = Present when focused

### TagsInput.Item
`[data-scope="tags-input"][data-part="item"]`, a `<div>`. Props: `index`, `value`, `disabled?`
- `data-value` = The value of the item
- `data-disabled` = Present when disabled

### TagsInput.ItemPreview
`[data-scope="tags-input"][data-part="item-preview"]`, a `<span>`
- `data-value` = The value of the item
- `data-disabled` = Present when disabled
- `data-highlighted` = Present when highlighted

### TagsInput.ItemText
`[data-scope="tags-input"][data-part="item-text"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-highlighted` = Present when highlighted

### TagsInput.ItemInput
`[data-scope="tags-input"][data-part="item-input"]`, a `<input>`

### TagsInput.ItemDeleteTrigger
`[data-scope="tags-input"][data-part="item-delete-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled
- `data-highlighted` = Present when highlighted

### TagsInput.Input
`[data-scope="tags-input"][data-part="input"]`, a `<input>`
- `data-invalid` = Present when invalid
- `data-readonly` = Present when read-only
- `data-empty` = Present when the content is empty

### TagsInput.ClearTrigger
`[data-scope="tags-input"][data-part="clear-trigger"]`, a `<button>`
- `data-readonly` = Present when read-only

## Props of TagsInput.Root

- `value` (`string[]`): The controlled tag value
- `inputValue` (`string`): The controlled tag input's value
- `disabled` (`boolean`): Whether the tags input should be disabled
- `invalid` (`boolean`): Whether the tags input is invalid
- `readOnly` (`boolean`): Whether the tags input should be read-only
- `required` (`boolean`): Whether the tags input is required
- `name` (`string`): The name attribute for the input. Useful for form submissions
- `form` (`string`): The associate form of the underlying input element.
- `max` (`number`, default Infinity): The max number of tags
- `maxLength` (`number`): The max length of the input.
- `addOnPaste` (`boolean`, default false): Whether to add a tag when you paste values into the tag input
- `allowDuplicates` (`boolean`, default false): Whether to allow duplicate tags.
- `blurBehavior` (`"clear" | "add"`): The behavior of the tags input when the input is blurred - `"add"`: add the input value as a new tag - `"clear"`: clear the input value
- `delimiter` (`string | RegExp`, default ","): The character that serves has: - event key to trigger the addition of a new tag - character used to split tags when pasting into the input
- `editable` (`boolean`, default true): Whether a tag can be edited after creation, by pressing `Enter` or double clicking.
- `placeholder` (`string`): The placeholder text for the input
- `onValueChange` (`((details: { value: string[] }) => void)`): Callback fired when the tag values is updated
- `onInputValueChange` (`((details: { inputValue: string }) => void)`): Callback fired when the input value is updated
- `onValueInvalid` (`((details: { reason: ValidityState }) => void)`): Callback fired when the max tag count is reached or the `validateTag` function returns `false`

## Keyboard, built in

- ArrowLeft: Moves focus to the previous tag item
- ArrowRight: Moves focus to the next tag item
- Backspace: Deletes the tag item that has visual focus or the last tag item
- Enter: When a tag item has visual focus, it puts the tag in edit mode.When the input has focus, it adds the value to the list of tags
- Delete: Deletes the tag item that has visual focus
- Control + V: When `addOnPaste` is set. Adds the pasted value as a tags
