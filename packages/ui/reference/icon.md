# Icon

A small drawing in the color of the text. Give it `role="img"`, `aria-label` and `aria-hidden={undefined}` if nothing next to it says the same.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Icon, Row, Text } from "@harpy/ui";

export default () => (
  <Row gap="large">
    <Icon icon="folder" size="large" />
    <Text><Icon icon="calendar" /> 24 December</Text>
    <Text tone="muted"><Icon icon="users" /> 4 people</Text>
    <Icon icon="star" tone="accent" size="large" role="img" aria-label="Favorite" aria-hidden={undefined} />
  </Row>
);
```

## Parts

### Icon
`[data-ui="icon"]`, a `<span>`.
- `icon`: `alert`, `arrow-left`, `arrow-right`, `bell`, `calendar`, `check`, `chevron-down`, `chevron-left`, `chevron-right`, `chevron-up`, `close`, `copy`, `dot`, `download`, `edit`, `external`, `eye`, `eye-off`, `file`, `filter`, `folder`, `half`, `home`, `info`, `link`, `menu`, `minus`, `more`, `pause`, `play`, `plus`, `redo`, `ring`, `search`, `send`, `settings`, `star`, `star-filled`, `trash`, `undo`, `upload`, `user`, `users`, or one of your own. In CSS: `data-icon`
- `tone`: `neutral`, `accent`, `success`, `warning`, `danger`, or one of your own. In CSS: `data-tone`
- `size`: `small`, `medium`, `large`. In CSS: `data-size`
