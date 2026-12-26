# Button

Does something. Only with an icon and no text it is square, and needs an `aria-label`. `busy` turns the icon into a spinner.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { createState } from "@harpy/harpy";
import { Button, Row } from "@harpy/ui";

export default () => {
  const isSaving = createState(false);
  return (
    <>
      <Row>
        <Button variant="primary" busy={isSaving} onClick={() => isSaving.set(true)}>{() => (isSaving() ? "Saving" : "Save")}</Button>
        <Button>Discard</Button>
        <Button variant="quiet" icon="undo">Undo</Button>
        <Button variant="link">Learn more</Button>
        <Button icon="more" aria-label="More" />
        <Button disabled>Not now</Button>
      </Row>
      <Row>
        <Button tone="danger" icon="trash">Delete</Button>
        <Button tone="danger" variant="primary">Delete for good</Button>
        <Button size="small">Small</Button>
        <Button size="large">Large</Button>
        <Button as="a" href="#button">A link</Button>
      </Row>
    </>
  );
};
```

## Parts

### Button
`[data-ui="button"]`, a `<button>`.
- `variant`: `neutral`, `primary`, `quiet`, `link`. In CSS: `data-variant`
- `tone`: `neutral`, `accent`, `success`, `warning`, `danger`, or one of your own. In CSS: `data-tone`
- `size`: `small`, `medium`, `large`. In CSS: `data-size`
- `icon`: `alert`, `arrow-left`, `arrow-right`, `bell`, `calendar`, `check`, `chevron-down`, `chevron-left`, `chevron-right`, `chevron-up`, `close`, `copy`, `dot`, `download`, `edit`, `external`, `eye`, `eye-off`, `file`, `filter`, `folder`, `half`, `home`, `info`, `link`, `menu`, `minus`, `more`, `pause`, `play`, `plus`, `redo`, `ring`, `search`, `send`, `settings`, `star`, `star-filled`, `trash`, `undo`, `upload`, `user`, `users`, or one of your own. In CSS: `data-icon`
- `busy`: `boolean`. In CSS: `data-busy`
