import { NumberInput } from "@harpy/ui";

/** The label on one side, the number on the other. */
export default () => (
  <NumberInput.Root value="2" min={0} max={9} data-variant="row">
    <NumberInput.Label>Guests</NumberInput.Label>
    <NumberInput.Control>
      <NumberInput.DecrementTrigger /><NumberInput.Input /><NumberInput.IncrementTrigger />
    </NumberInput.Control>
  </NumberInput.Root>
);
