# Skeleton

Keeps the place of a text that is still loading.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Skeleton, Stack } from "@harpy/ui";

export default () => (
  <Stack gap="small" aria-busy="true">
    <Skeleton style="width: 40%" />
    <Skeleton />
    <Skeleton style="width: 80%" />
  </Stack>
);
```

## Parts

### Skeleton
`[data-ui="skeleton"]`, a `<span>`.
