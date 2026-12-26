import { createState } from "@harpy/harpy";
import { Select } from "@harpy/ui";

export default () => {
  const size = createState<string[]>([]);
  return (
    <>
      <Select.Root value={size} onValueChange={({ value }) => size.set(value)} name="size">
        <Select.Label>Size</Select.Label>
        <Select.Control>
          <Select.Trigger>
            <Select.ValueText placeholder="Choose a size" /> <Select.Indicator />
          </Select.Trigger>
        </Select.Control>
        <Select.Positioner>
          <Select.Content>
            <Select.ItemGroup>
              <Select.ItemGroupLabel>Adults</Select.ItemGroupLabel>
              <Select.Item value="s"><Select.ItemText>Small</Select.ItemText> <Select.ItemIndicator /></Select.Item>
              <Select.Item value="m"><Select.ItemText>Medium</Select.ItemText> <Select.ItemIndicator /></Select.Item>
              <Select.Item value="l" disabled><Select.ItemText>Large</Select.ItemText></Select.Item>
            </Select.ItemGroup>
          </Select.Content>
        </Select.Positioner>
      </Select.Root>
      <output>{() => size().join(", ")}</output>
    </>
  );
};
