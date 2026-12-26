import { createState } from "@harpy/harpy";
import { DatePicker } from "@harpy/ui";

/** The same calendar shows days, months and years. A click on the month goes one step out. */
const Calendar = () => (
  <DatePicker.Positioner>
    <DatePicker.Content>
      <DatePicker.ViewControl>
        <DatePicker.PrevTrigger />
        <DatePicker.ViewTrigger><DatePicker.RangeText /></DatePicker.ViewTrigger>
        <DatePicker.NextTrigger />
      </DatePicker.ViewControl>
      <DatePicker.Table />
    </DatePicker.Content>
  </DatePicker.Positioner>
);

export default () => {
  const day = createState(["2026-12-24"]);
  const stay = createState<string[]>([]);
  return (
    <>
      <DatePicker.Root
        value={day} onValueChange={({ value }) => day.set(value)} name="delivery"
        min="2026-12-10" unavailableDates={["2026-12-25"]} startOfWeek={1}
      >
        <DatePicker.Label>Delivery</DatePicker.Label>
        <DatePicker.Control>
          <DatePicker.Input />
          <DatePicker.Trigger>Choose a day</DatePicker.Trigger>
        </DatePicker.Control>
        <Calendar />
      </DatePicker.Root>
      <output>{() => day().join()}</output>

      <DatePicker.Root selectionMode="range" value={stay} onValueChange={({ value }) => stay.set(value)}>
        <DatePicker.Control>
          <DatePicker.Label index={0}>From</DatePicker.Label> <DatePicker.Input index={0} />
          <DatePicker.Label index={1}>To</DatePicker.Label> <DatePicker.Input index={1} />
          <DatePicker.Trigger>Choose your stay</DatePicker.Trigger>
        </DatePicker.Control>
        <Calendar />
      </DatePicker.Root>
      <output>{() => stay().join(" to ")}</output>
    </>
  );
};
