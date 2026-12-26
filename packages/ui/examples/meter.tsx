import { Meter, Text } from "@harpy/ui";

export default () => (
  <>
    <Meter.Root aria-label="61 of 70 seats are taken">
      <Meter.Segment value={61} /><Meter.Segment value={9} tone="neutral" />
    </Meter.Root>
    <Text size="small"><b>61</b> of 70 seats are taken</Text>
    <Meter.Root size="large" aria-label="12 on time, 3 late, 1 cancelled">
      <Meter.Segment value={12} tone="success" /><Meter.Segment value={3} tone="warning" /><Meter.Segment value={1} tone="danger" />
    </Meter.Root>
  </>
);
