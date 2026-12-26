import { createState } from "@harpy/harpy";
import { Dialog } from "@harpy/ui";

export default () => {
  const open = createState(false);
  return (
    <>
      <Dialog.Root open={open} onOpenChange={details => open.set(details.open)}>
        <Dialog.Trigger>Edit profile</Dialog.Trigger>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Title>Edit profile</Dialog.Title>
            <Dialog.Description>Others can see your name.</Dialog.Description>
            <label>Name <input value="Ada" /></label>
            <button type="button" onClick={() => open.set(false)}>Save</button>
            <Dialog.CloseTrigger aria-label="Close" />
          </Dialog.Content>
        </Dialog.Positioner>
      </Dialog.Root>
      <output>{() => (open() ? "Open" : "Closed")}</output>
    </>
  );
};
