# Meter

How a whole is divided. Give it an `aria-label` that says it in words. For how far something is, use `Progress`.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Meter, Text } from "@harpy/ui";

export default () => (
  <>
    <Meter.Root aria-label="61 of 70 seats are taken">
      <Meter.Segment value={61} /><Meter.Segment value={9} tone="neutral" />
    </Meter.Root>
    <Text size="small"><b>61</b> of 70 seats are taken</Text>
    <Meter.Root size="large" aria-label="12 on time, 3 late, 1 cancelled">
      <Meter.Segment value={12} tone="success" /><Meter.Segment value={3} tone="warning" /><Meter.Segment value={1} tone="danger" />
    </Meter.Root>
  </>
);
```

## Parts

### Meter.Root
`[data-ui="meter"]`, a `<div>`. How a whole is divided. Give it an `aria-label` that says it in words. For how far something is, use `Progress`.
- `size`: `small`, `medium`, `large`. In CSS: `data-size`

### Meter.Segment
`[data-ui="meter-segment"]`, a `<span>`. A share of the whole, in proportion to the values of the others.
- `value`: `number`. In CSS: `--value`
- `tone`: `neutral`, `accent`, `success`, `warning`, `danger`, or one of your own. In CSS: `data-tone`
