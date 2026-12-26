import { Stack, Text } from "@harpy/ui";

export default () => (
  <Stack gap="small">
    <Text size="huge">A sentence to remember</Text>
    <Text size="large">The first lines of a page</Text>
    <Text>What most of a page is made of</Text>
    <Text size="small" tone="muted">Something on the side</Text>
    <Text weight="bold">A name</Text>
    <Text tone="danger">What went wrong</Text>
  </Stack>
);
