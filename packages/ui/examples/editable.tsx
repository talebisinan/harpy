import { createState } from "@harpy/harpy";
import { Editable } from "@harpy/ui";

export default () => {
  const title = createState("Trip to Lisbon");
  return (
    <>
      <Editable.Root value={title} onValueCommit={({ value }) => title.set(value)} placeholder="Untitled" activationMode="dblclick">
        <Editable.Label>Title</Editable.Label>
        <Editable.Area>
          <Editable.Input />
          <Editable.Preview />
        </Editable.Area>
        <Editable.Control>
          <Editable.EditTrigger>Rename</Editable.EditTrigger>
          <Editable.SubmitTrigger>Save</Editable.SubmitTrigger>
          <Editable.CancelTrigger>Cancel</Editable.CancelTrigger>
        </Editable.Control>
      </Editable.Root>
      <output>{title}</output>
    </>
  );
};
