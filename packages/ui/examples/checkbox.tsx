import { createState } from "@harpy/harpy";
import { Checkbox } from "@harpy/ui";

export default () => {
  const accepted = createState<boolean | "indeterminate">(false);
  return (
    <>
      <Checkbox.Root checked={accepted} onCheckedChange={({ checked }) => accepted.set(checked)} name="terms">
        <Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>
        <Checkbox.Label>I accept the terms</Checkbox.Label>
      </Checkbox.Root>
      <output>{() => (accepted() === true ? "Accepted" : "Not accepted")}</output>
    </>
  );
};
