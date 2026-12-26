import { Stack, Switch, Text } from "@harpy/ui";

/** The label on one side, the switch on the other. */
export default () => (
  <Switch.Root checked data-variant="row">
    <Switch.Control><Switch.Thumb /></Switch.Control>
    <Switch.Label>
      <Stack gap="none">
        <Text weight="bold">Gift wrapping</Text>
        <Text size="small" tone="muted">With a card, for free.</Text>
      </Stack>
    </Switch.Label>
  </Switch.Root>
);
