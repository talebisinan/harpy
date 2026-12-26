# List

Entries below each other. `lines` puts lines between them instead of space.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Button, List, Stack, Text } from "@harpy/ui";

const PEOPLE = [{ name: "Ada", role: "Plays the piano" }, { name: "Grace", role: "Plays the drums" }];

export default () => (
  <List.Root>
    {PEOPLE.map(({ name, role }) => (
      <List.Item>
        <Stack gap="none">
          <Text weight="medium">{name}</Text>
          <Text size="small" tone="muted">{role}</Text>
        </Stack>
        <Button variant="link" aria-label={`Remove ${name}`}>Remove</Button>
      </List.Item>
    ))}
  </List.Root>
);
```

## Parts

### List.Root
`[data-ui="list"]`, a `<ul>`. Entries below each other. `lines` puts lines between them instead of space.
- `variant`: `rows`, `lines`. In CSS: `data-variant`

### List.Item
`[data-ui="list-item"]`, a `<li>`. An entry, with its content side by side. Put what should fill the space in a `Stack`.
