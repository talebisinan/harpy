# Clipboard

Copies a text and says so for a moment.

Page code: `@harpy/ui/page/clipboard`

## Example

```tsx
import { Clipboard } from "@harpy/ui";

export default () => (
  <Clipboard.Root value="https://example.com/invite">
    <Clipboard.Label>Invitation link</Clipboard.Label>
    <Clipboard.Control>
      <Clipboard.Input />
      <Clipboard.Trigger>
        <Clipboard.Indicator copied={false}>Copy</Clipboard.Indicator>
        <Clipboard.Indicator copied>Copied</Clipboard.Indicator>
      </Clipboard.Trigger>
    </Clipboard.Control>
  </Clipboard.Root>
);
```

## Parts to style

### Clipboard.Root
`[data-scope="clipboard"][data-part="root"]`, a `<div>`
- `data-copied` = Present when copied state is true

### Clipboard.Label
`[data-scope="clipboard"][data-part="label"]`, a `<label>`
- `data-copied` = Present when copied state is true

### Clipboard.Control
`[data-scope="clipboard"][data-part="control"]`, a `<div>`
- `data-copied` = Present when copied state is true

### Clipboard.Input
`[data-scope="clipboard"][data-part="input"]`, a `<input>`
- `data-copied` = Present when copied state is true
- `data-readonly` = Present when read-only

### Clipboard.Trigger
`[data-scope="clipboard"][data-part="trigger"]`, a `<button>`
- `data-copied` = Present when copied state is true

### Clipboard.Indicator
`[data-scope="clipboard"][data-part="indicator"]`, a `<span>`. Props: `copied`

## Props of Clipboard.Root

- `value` (`string`): The controlled value of the clipboard
- `timeout` (`number`, default 3000): The timeout for the copy operation
- `onValueChange` (`((details: { value: string }) => void)`): The function to be called when the value changes
- `onStatusChange` (`((details: { copied: boolean }) => void)`): The function to be called when the value is copied to the clipboard
