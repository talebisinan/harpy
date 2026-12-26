import { createState } from "@harpy/harpy";
import { Field } from "@harpy/ui";

export default () => {
  const email = createState("");
  return (
    <Field.Root invalid={() => email() !== "" && !email().includes("@")} required>
      <Field.Label>Email</Field.Label>
      <Field.Control type="email" value={email} onInput={({ value }) => email.set(value ?? "")} />
      <Field.Description>We only write when it matters.</Field.Description>
      <Field.ErrorMessage>That does not look like an address.</Field.ErrorMessage>
    </Field.Root>
  );
};
