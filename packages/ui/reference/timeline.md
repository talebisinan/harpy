# Timeline

What happened, step by step, along a line.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Text, Timeline } from "@harpy/ui";

export default () => (
  <Timeline.Root>
    <Timeline.Item icon="check" tone="success"><Text weight="bold">Ordered</Text> Monday, 9:12</Timeline.Item>
    <Timeline.Item><Text weight="bold">Packed</Text> Tuesday, 14:30</Timeline.Item>
    <Timeline.Item tone="accent" busy><Text weight="bold">On its way</Text> Arrives tomorrow</Timeline.Item>
  </Timeline.Root>
);
```

## Parts

### Timeline.Root
`[data-ui="timeline"]`, a `<ol>`. What happened, step by step, along a line.

### Timeline.Item
`[data-ui="timeline-item"]`, a `<li>`. A step. It shows its number, or its icon.
- `tone`: `neutral`, `accent`, `success`, `warning`, `danger`, or one of your own. In CSS: `data-tone`
- `icon`: `alert`, `arrow-left`, `arrow-right`, `bell`, `calendar`, `check`, `chevron-down`, `chevron-left`, `chevron-right`, `chevron-up`, `close`, `copy`, `dot`, `download`, `edit`, `external`, `eye`, `eye-off`, `file`, `filter`, `folder`, `half`, `home`, `info`, `link`, `menu`, `minus`, `more`, `pause`, `play`, `plus`, `redo`, `ring`, `search`, `send`, `settings`, `star`, `star-filled`, `trash`, `undo`, `upload`, `user`, `users`, or one of your own. In CSS: `data-icon`
- `busy`: `boolean`. In CSS: `data-busy`
