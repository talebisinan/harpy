import { Text, Timeline } from "@harpy/ui";

export default () => (
  <Timeline.Root>
    <Timeline.Item icon="check" tone="success"><Text weight="bold">Ordered</Text> Monday, 9:12</Timeline.Item>
    <Timeline.Item><Text weight="bold">Packed</Text> Tuesday, 14:30</Timeline.Item>
    <Timeline.Item tone="accent" busy><Text weight="bold">On its way</Text> Arrives tomorrow</Timeline.Item>
  </Timeline.Root>
);
