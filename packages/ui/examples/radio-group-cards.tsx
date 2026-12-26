import { RadioGroup, Text } from "@harpy/ui";

/** Choices on cards, with room for a description. */
export default () => (
  <RadioGroup.Root value="express" data-variant="cards">
    <RadioGroup.Label>Delivery</RadioGroup.Label>
    <RadioGroup.Item value="standard">
      <RadioGroup.ItemControl /> <RadioGroup.ItemText>Standard</RadioGroup.ItemText>
    </RadioGroup.Item>
    <RadioGroup.Item value="express">
      <RadioGroup.ItemControl />
      <RadioGroup.ItemText>Express <Text size="small" tone="muted">Arrives tomorrow.</Text></RadioGroup.ItemText>
    </RadioGroup.Item>
  </RadioGroup.Root>
);
