import type { Child } from "@harpy/harpy";
import { Dialog, Menu, Tooltip } from "@harpy/ui";

/** Your own component can be any part, as long as it passes its props on to one element. */
const DangerButton = ({ children, ...props }: { children?: Child }) => (
  <button {...props} class="danger">{children}</button>
);

/** One button that opens a dialog, has a tooltip and is your own component. */
export default () => (
  <Dialog.Root>
    <Tooltip.Root openDelay={0}>
      <Tooltip.Trigger as={Dialog.Trigger}>Settings</Tooltip.Trigger>
      <Tooltip.Positioner><Tooltip.Content>Opens the settings</Tooltip.Content></Tooltip.Positioner>
    </Tooltip.Root>
    <Dialog.Backdrop />
    <Dialog.Positioner>
      <Dialog.Content>
        <Dialog.Title>Settings</Dialog.Title>
        <Menu.Root>
          <Menu.Trigger as={DangerButton}>Reset</Menu.Trigger>
          <Menu.Positioner>
            <Menu.Content><Menu.Item value="all">Reset everything</Menu.Item></Menu.Content>
          </Menu.Positioner>
        </Menu.Root>
        <Dialog.CloseTrigger>Done</Dialog.CloseTrigger>
      </Dialog.Content>
    </Dialog.Positioner>
  </Dialog.Root>
);
