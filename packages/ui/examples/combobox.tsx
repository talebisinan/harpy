import { createState, For } from "@harpy/harpy";
import { Combobox } from "@harpy/ui";

const COUNTRIES = ["Denmark", "France", "Germany", "Norway", "Sweden"];

export default () => {
  const country = createState<string[]>([]);
  return (
    <>
      <Combobox.Root value={country} onValueChange={({ value }) => country.set(value)} openOnClick>
        <Combobox.Label>Country</Combobox.Label>
        <Combobox.Control>
          <Combobox.Input placeholder="Type to search" />
          <Combobox.Trigger aria-label="Show countries" />
        </Combobox.Control>
        <Combobox.Positioner>
          <Combobox.Content>
            <Combobox.Empty>No country found</Combobox.Empty>
            <For each={COUNTRIES} key={name => name}>
              {name => (
                <Combobox.Item value={name}>
                  <Combobox.ItemText>{name}</Combobox.ItemText>
                  <Combobox.ItemIndicator />
                </Combobox.Item>
              )}
            </For>
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox.Root>
      <output>{() => country().join(", ")}</output>
    </>
  );
};
