# Row

Side by side, in several lines if there is no room.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Button, Row, Text } from "@harpy/ui";

export default () => (
  <Row justify="between">
    <Text weight="bold">3 files chosen</Text>
    <Row><Button>Cancel</Button><Button variant="primary">Move</Button></Row>
  </Row>
);
```

## Parts

### Row
`[data-ui="row"]`, a `<div>`.
- `gap`: `none`, `tiny`, `small`, `medium`, `large`, `huge`. In CSS: `data-gap`
- `align`: `start`, `center`, `end`, `stretch`, `baseline`. In CSS: `data-align`
- `justify`: `start`, `center`, `end`, `between`. In CSS: `data-justify`
