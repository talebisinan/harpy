import { Tooltip } from "@harpy/ui";

export default () => (
  <Tooltip.Root openDelay={0}>
    <Tooltip.Trigger>Archive</Tooltip.Trigger>
    <Tooltip.Positioner>
      <Tooltip.Content>Moves it out of your inbox</Tooltip.Content>
    </Tooltip.Positioner>
  </Tooltip.Root>
);
