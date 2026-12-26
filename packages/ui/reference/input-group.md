# InputGroup

Makes a text field and what is in it, such as an icon or a button, look like one field.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Button, Icon, InputGroup } from "@harpy/ui";

export default () => (
  <>
    <InputGroup>
      <Icon icon="search" />
      <input type="search" aria-label="Search" placeholder="Search" />
    </InputGroup>
    <InputGroup>
      <textarea aria-label="Message" placeholder="Write a message" rows={1} style="min-height: 0" />
      <Button variant="primary" icon="send" aria-label="Send" />
    </InputGroup>
  </>
);
```

## Parts

### InputGroup
`[data-ui="input-group"]`, a `<div>`.
