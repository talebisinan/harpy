# Callout

A box that stands out, for a notice or a question with its answer.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Button, Callout, InputGroup, Text } from "@harpy/ui";

export default () => (
  <>
    <Callout icon="info">The office is closed on Friday.</Callout>
    <Callout tone="danger" icon="alert">The last backup did not work.</Callout>
    <Callout tone="warning">
      <Text size="large" weight="medium">Nobody was home. When should we come back?</Text>
      <InputGroup>
        <input aria-label="Your answer" placeholder="For example: Friday after 5 pm" />
        <Button variant="primary">Send</Button>
      </InputGroup>
    </Callout>
  </>
);
```

## Parts

### Callout
`[data-ui="callout"]`, a `<div>`.
- `tone`: `neutral`, `accent`, `success`, `warning`, `danger`, or one of your own. In CSS: `data-tone`
- `icon`: `alert`, `arrow-left`, `arrow-right`, `bell`, `calendar`, `check`, `chevron-down`, `chevron-left`, `chevron-right`, `chevron-up`, `close`, `copy`, `dot`, `download`, `edit`, `external`, `eye`, `eye-off`, `file`, `filter`, `folder`, `half`, `home`, `info`, `link`, `menu`, `minus`, `more`, `pause`, `play`, `plus`, `redo`, `ring`, `search`, `send`, `settings`, `star`, `star-filled`, `trash`, `undo`, `upload`, `user`, `users`, or one of your own. In CSS: `data-icon`
