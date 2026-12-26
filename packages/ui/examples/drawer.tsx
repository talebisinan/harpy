import { Drawer } from "@harpy/ui";

export default () => (
  <Drawer.Root>
    <Drawer.Trigger>Filters</Drawer.Trigger>
    <Drawer.Backdrop />
    <Drawer.Positioner>
      <Drawer.Content>
        <Drawer.Grabber><Drawer.GrabberIndicator /></Drawer.Grabber>
        <Drawer.Title>Filters</Drawer.Title>
        <Drawer.Description>Choose what to show.</Drawer.Description>
        <Drawer.CloseTrigger>Done</Drawer.CloseTrigger>
      </Drawer.Content>
    </Drawer.Positioner>
  </Drawer.Root>
);
