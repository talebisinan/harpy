# Card

A surface for things that belong together. With `scroll`, its content scrolls once it is higher than the `max-height` you give it. With `as="button"` or `as="a"` all of it can be pressed, and `aria-pressed` or `aria-current` shows that it is chosen.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { createState } from "@harpy/harpy";
import { Card, Grid, Text } from "@harpy/ui";

const PLANS = [
  { id: "small", name: "Small", what: "For one person" },
  { id: "team", name: "Team", what: "For up to 20 people" },
];

export default () => {
  const chosen = createState("team");
  return (
    <>
      <Grid columns="narrow">
        {PLANS.map(({ id, name, what }) => (
          <Card as="button" type="button" aria-pressed={() => chosen() === id} onClick={() => chosen.set(id)}>
            <Text weight="bold">{name}</Text>
            <Text tone="muted">{what}</Text>
          </Card>
        ))}
      </Grid>
      <Card variant="panel">
        <h2>A panel</h2>
        <p>It holds other cards and forms.</p>
        <Card variant="flat">A flat card lies in it without a shadow.</Card>
      </Card>
    </>
  );
};
```

```tsx
import { Card, Switch } from "@harpy/ui";

const TOPICS = ["Comments", "Mentions", "New people", "Payments", "News", "Tips"];

/** It scrolls once it is higher than its `max-height`. */
export default () => (
  <Card variant="panel" scroll style="max-height: 14rem" tabindex={0} role="region" aria-label="What to tell you about">
    {TOPICS.map(topic => (
      <Switch.Root checked data-variant="row">
        <Switch.Control><Switch.Thumb /></Switch.Control>
        <Switch.Label>{topic}</Switch.Label>
      </Switch.Root>
    ))}
  </Card>
);
```

## Parts

### Card
`[data-ui="card"]`, a `<div>`.
- `variant`: `card`, `panel`, `flat`. In CSS: `data-variant`
- `tone`: `neutral`, `accent`, `success`, `warning`, `danger`, or one of your own. In CSS: `data-tone`
- `scroll`: `boolean`. In CSS: `data-scroll`
