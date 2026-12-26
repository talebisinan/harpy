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
