import { createState } from "@harpy/harpy";
import { PinInput } from "@harpy/ui";

export default () => {
  const code = createState("");
  return (
    <PinInput.Root otp onValueComplete={({ valueAsString }) => code.set(valueAsString)}>
      <PinInput.Label>Code</PinInput.Label>
      <PinInput.Control>
        {[0, 1, 2, 3].map(index => <PinInput.Input index={index} />)}
      </PinInput.Control>
      <output>{code}</output>
    </PinInput.Root>
  );
};
