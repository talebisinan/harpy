import { ToggleGroup } from "@harpy/ui";

export default () => (
  <ToggleGroup.Root value={["left"]} aria-label="Alignment">
    <ToggleGroup.Item value="left">Left</ToggleGroup.Item>
    <ToggleGroup.Item value="center">Center</ToggleGroup.Item>
    <ToggleGroup.Item value="right">Right</ToggleGroup.Item>
  </ToggleGroup.Root>
);
