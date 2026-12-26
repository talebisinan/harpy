# Badge

Says how something is doing, in a word or a number. `busy` makes its dot pulse.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Badge, Row } from "@harpy/ui";

export default () => (
  <>
    <Row>
      <Badge>Draft</Badge>
      <Badge tone="accent">New</Badge>
      <Badge tone="success" icon="check">Paid</Badge>
      <Badge tone="warning" icon="alert">Late</Badge>
      <Badge tone="danger" icon="close">Failed</Badge>
    </Row>
    <Row>
      <Badge variant="solid" tone="accent" busy>Sending</Badge>
      <Badge variant="solid" tone="warning" icon="alert">Unpaid</Badge>
      <Badge variant="solid" tone="danger">3</Badge>
    </Row>
    <Row gap="large">
      <Badge variant="plain" icon="check">Delivered</Badge>
      <Badge variant="plain" tone="accent" busy>Sending</Badge>
      <Badge variant="plain" icon="pause">On hold</Badge>
      <Badge variant="plain" icon="ring">New</Badge>
    </Row>
  </>
);
```

## Parts

### Badge
`[data-ui="badge"]`, a `<span>`.
- `variant`: `soft`, `solid`, `plain`. In CSS: `data-variant`
- `tone`: `neutral`, `accent`, `success`, `warning`, `danger`, or one of your own. In CSS: `data-tone`
- `icon`: `alert`, `arrow-left`, `arrow-right`, `bell`, `calendar`, `check`, `chevron-down`, `chevron-left`, `chevron-right`, `chevron-up`, `close`, `copy`, `dot`, `download`, `edit`, `external`, `eye`, `eye-off`, `file`, `filter`, `folder`, `half`, `home`, `info`, `link`, `menu`, `minus`, `more`, `pause`, `play`, `plus`, `redo`, `ring`, `search`, `send`, `settings`, `star`, `star-filled`, `trash`, `undo`, `upload`, `user`, `users`, or one of your own. In CSS: `data-icon`
- `busy`: `boolean`. In CSS: `data-busy`
