import { Popover } from "@harpy/ui";

export default () => (
  <Popover.Root>
    <Popover.Trigger>Share</Popover.Trigger>
    <Popover.Positioner>
      <Popover.Content>
        <Popover.Arrow><Popover.ArrowTip /></Popover.Arrow>
        <Popover.Title>Share this page</Popover.Title>
        <Popover.Description>Anyone with the link can read it.</Popover.Description>
        <Popover.CloseTrigger>Done</Popover.CloseTrigger>
      </Popover.Content>
    </Popover.Positioner>
  </Popover.Root>
);
