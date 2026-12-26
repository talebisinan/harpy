import { RadioGroup } from "@harpy/ui";

export default () => (
  <RadioGroup.Root value="monthly" name="plan">
    <RadioGroup.Label>Plan</RadioGroup.Label>
    <RadioGroup.Item value="monthly">
      <RadioGroup.ItemControl /> <RadioGroup.ItemText>Monthly</RadioGroup.ItemText>
    </RadioGroup.Item>
    <RadioGroup.Item value="yearly">
      <RadioGroup.ItemControl /> <RadioGroup.ItemText>Yearly</RadioGroup.ItemText>
    </RadioGroup.Item>
  </RadioGroup.Root>
);
