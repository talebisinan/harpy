# Stack

One below the other.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Button, Card, Stack, Text } from "@harpy/ui";

export default () => (
  <Card>
    <Stack gap="tiny">
      <Text weight="bold">Lisbon</Text>
      <Text tone="muted">Three days in May</Text>
    </Stack>
    <Stack align="start"><Button>Open</Button></Stack>
  </Card>
);
```

## Parts

### Stack
`[data-ui="stack"]`, a `<div>`.
- `gap`: `none`, `tiny`, `small`, `medium`, `large`, `huge`. In CSS: `data-gap`
- `align`: `start`, `center`, `end`, `stretch`, `baseline`. In CSS: `data-align`
