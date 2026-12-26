# Text

Text that is quieter, louder, smaller or larger than what is around it.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Stack, Text } from "@harpy/ui";

export default () => (
  <Stack gap="small">
    <Text size="huge">A sentence to remember</Text>
    <Text size="large">The first lines of a page</Text>
    <Text>What most of a page is made of</Text>
    <Text size="small" tone="muted">Something on the side</Text>
    <Text weight="bold">A name</Text>
    <Text tone="danger">What went wrong</Text>
  </Stack>
);
```

## Parts

### Text
`[data-ui="text"]`, a `<span>`.
- `tone`: `muted`, `neutral`, `accent`, `success`, `warning`, `danger`, or one of your own. In CSS: `data-tone`
- `size`: `small`, `medium`, `large`, `huge`. In CSS: `data-size`
- `weight`: `regular`, `medium`, `bold`. In CSS: `data-weight`
- `truncate`: `boolean`. In CSS: `data-truncate`
