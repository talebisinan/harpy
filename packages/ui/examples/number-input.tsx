import { NumberInput } from "@harpy/ui";

export default () => (
  <NumberInput.Root value="2" min={0} max={10}>
    <NumberInput.Label>Tickets</NumberInput.Label>
    <NumberInput.Control>
      <NumberInput.DecrementTrigger />
      <NumberInput.Input />
      <NumberInput.IncrementTrigger />
    </NumberInput.Control>
  </NumberInput.Root>
);
