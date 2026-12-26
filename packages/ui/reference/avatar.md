# Avatar

A picture of a person, with a fallback until it has loaded or when it cannot load.

Page code: `@harpy/ui/page/avatar`

## Example

```tsx
import { Avatar } from "@harpy/ui";

export default () => (
  <Avatar.Root>
    <Avatar.Image src="/ada.jpg" alt="Ada Lovelace" />
    <Avatar.Fallback>AL</Avatar.Fallback>
  </Avatar.Root>
);
```

## With the default style

- `data-size="small" | "large"` : another size

## Parts to style

### Avatar.Root
`[data-scope="avatar"][data-part="root"]`, a `<span>`

### Avatar.Image
`[data-scope="avatar"][data-part="image"]`, a `<img>`
- `data-state` = "visible" or "hidden"

### Avatar.Fallback
`[data-scope="avatar"][data-part="fallback"]`, a `<span>`
- `data-state` = "hidden" or "visible"

## Props of Avatar.Root

- `onStatusChange` (`((details: { status: LoadStatus }) => void)`): Functional called when the image loading status changes.
