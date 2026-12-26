import { Button, Card, Stack, Text } from "@harpy/ui";

export default () => (
  <Card>
    <Stack gap="tiny">
      <Text weight="bold">Lisbon</Text>
      <Text tone="muted">Three days in May</Text>
    </Stack>
    <Stack align="start"><Button>Open</Button></Stack>
  </Card>
);
