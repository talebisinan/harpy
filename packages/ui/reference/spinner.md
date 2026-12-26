# Spinner

Turns while something is loading.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Row, Spinner, Text } from "@harpy/ui";

export default () => (
  <Row gap="medium">
    <Spinner size="small" /> <Spinner /> <Spinner size="large" />
    <Text tone="muted">Loading your files</Text>
  </Row>
);
```

## Parts

### Spinner
`[data-ui="spinner"]`, a `<span>`.
- `size`: `small`, `medium`, `large`. In CSS: `data-size`
