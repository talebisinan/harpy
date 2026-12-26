# Grid

As many equal columns as fit. `columns` says how wide they are at least.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Card, Grid } from "@harpy/ui";

const CITIES = ["Bergen", "Cork", "Gdansk", "Kiel", "Porto"];

export default () => (
  <Grid columns="narrow" gap="small">
    {CITIES.map(city => <Card>{city}</Card>)}
  </Grid>
);
```

## Parts

### Grid
`[data-ui="grid"]`, a `<div>`.
- `gap`: `none`, `tiny`, `small`, `medium`, `large`, `huge`. In CSS: `data-gap`
- `columns`: `narrow`, `medium`, `wide`. In CSS: `data-columns`
