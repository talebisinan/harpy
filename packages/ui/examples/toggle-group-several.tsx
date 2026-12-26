import { ToggleGroup } from "@harpy/ui";

/** With a tone, what is chosen is filled, which is easier to see where several can be chosen. */
export default () => (
  <ToggleGroup.Root multiple value={["cheese", "olives"]} data-variant="chips" data-tone="accent" aria-label="Toppings">
    <ToggleGroup.Item value="cheese">Cheese</ToggleGroup.Item>
    <ToggleGroup.Item value="olives">Olives</ToggleGroup.Item>
    <ToggleGroup.Item value="basil">Basil</ToggleGroup.Item>
  </ToggleGroup.Root>
);
