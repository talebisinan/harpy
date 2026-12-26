import { createState } from "@harpy/harpy";
import { AlertDialog, Row } from "@harpy/ui";

export default () => {
  const isDeleted = createState(false);
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger>Delete project</AlertDialog.Trigger>
      <AlertDialog.Backdrop />
      <AlertDialog.Positioner>
        <AlertDialog.Content>
          <AlertDialog.Title>Delete this project?</AlertDialog.Title>
          <AlertDialog.Description>You cannot undo this.</AlertDialog.Description>
          <Row justify="end">
            <AlertDialog.CloseTrigger>Cancel</AlertDialog.CloseTrigger>
            <AlertDialog.CloseTrigger data-variant="primary" data-tone="danger" onClick={() => isDeleted.set(true)}>Delete</AlertDialog.CloseTrigger>
          </Row>
        </AlertDialog.Content>
      </AlertDialog.Positioner>
      <output>{() => (isDeleted() ? "Deleted" : "Still there")}</output>
    </AlertDialog.Root>
  );
};
