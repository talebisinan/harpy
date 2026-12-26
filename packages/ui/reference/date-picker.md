# DatePicker

One date, several or a range, typed or chosen from a calendar. Table and RangeText fill themselves. Dates are strings such as "2026-12-24".

Page code: `@harpy/ui/page/date-picker`

## Example

```tsx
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
```

## Parts to style

### DatePicker.Root
`[data-scope="date-picker"][data-part="root"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-empty` = Present when the content is empty

### DatePicker.Label
`[data-scope="date-picker"][data-part="label"]`, a `<label>`. Props: `index?`
- `data-state` = "open" or "closed"
- `data-index` = The index of the item
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-invalid` = Present when invalid

### DatePicker.Control
`[data-scope="date-picker"][data-part="control"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-placeholder-shown` = Present when placeholder is shown
- `data-invalid` = Present when invalid

### DatePicker.Input
`[data-scope="date-picker"][data-part="input"]`, a `<input>`. Props: `index?`
- `data-index` = The index of the item
- `data-state` = "open" or "closed"
- `data-placeholder-shown` = Present when placeholder is shown
- `data-invalid` = Present when invalid

### DatePicker.Trigger
`[data-scope="date-picker"][data-part="trigger"]`, a `<button>`
- `data-placement` = The placement of the trigger
- `data-side` = The side of the trigger that the trigger is positioned on
- `data-state` = "open" or "closed"
- `data-placeholder-shown` = Present when placeholder is shown

### DatePicker.ClearTrigger
`[data-scope="date-picker"][data-part="clear-trigger"]`, a `<button>`

### DatePicker.Positioner
`[data-scope="date-picker"][data-part="positioner"]`, a `<div>`
- `--reference-width` : The width of the reference element
- `--reference-height` : The height of the root
- `--available-width` : The available width in viewport
- `--available-height` : The available height in viewport
- `--x` : The x position for transform
- `--y` : The y position for transform
- `--z-index` : The z-index value
- `--transform-origin` : The transform origin for animations

### DatePicker.Content
`[data-scope="date-picker"][data-part="content"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-nested` = popover
- `data-has-nested` = popover
- `data-placement` = The placement of the content
- `data-side` = The side of the trigger that the content is positioned on
- `data-inline` = Present when the content is inline
- `--layer-index` : The index of the dismissable in the layer stack
- `--nested-layer-count` : The number of nested date-pickers

### DatePicker.View
`[data-scope="date-picker"][data-part="view"]`, a `<div>`. Props: `view`
- `data-view` = "day" or "month" or "year"

### DatePicker.ViewControl
`[data-scope="date-picker"][data-part="view-control"]`, a `<div>`
- `data-view` = "day" or "month" or "year"

### DatePicker.PrevTrigger
`[data-scope="date-picker"][data-part="prev-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled

### DatePicker.ViewTrigger
`[data-scope="date-picker"][data-part="view-trigger"]`, a `<button>`
- `data-view` = "day" or "month" or "year"
- `data-disabled` = Present when disabled

### DatePicker.RangeText
`[data-scope="date-picker"][data-part="range-text"]`, a `<span>`. Props: `index?`

### DatePicker.NextTrigger
`[data-scope="date-picker"][data-part="next-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled

### DatePicker.MonthSelect
`[data-scope="date-picker"][data-part="month-select"]`, a `<select>`

### DatePicker.YearSelect
`[data-scope="date-picker"][data-part="year-select"]`, a `<select>`

### DatePicker.Table
`[data-scope="date-picker"][data-part="table"]`, a `<table>`. Props: `index?`
- `data-columns`
- `data-view` = "day" or "month" or "year"

### DatePicker.PresetTrigger
`[data-scope="date-picker"][data-part="preset-trigger"]`, a `<button>`. Props: `value`

### TableHead, added by the page
`[data-scope="date-picker"][data-part="table-head"]`, a `<thead>`
- `data-view` = "day" or "month" or "year"
- `data-disabled` = Present when disabled

### TableBody, added by the page
`[data-scope="date-picker"][data-part="table-body"]`, a `<tbody>`
- `data-view` = "day" or "month" or "year"
- `data-disabled` = Present when disabled

### TableRow, added by the page
`[data-scope="date-picker"][data-part="table-row"]`, a `<tr>`
- `data-disabled` = Present when disabled
- `data-view` = "day" or "month" or "year"

### TableHeader, added by the page
`[data-scope="date-picker"][data-part="table-header"]`, a `<th>`
- `data-view` = "day" or "month" or "year"
- `data-disabled` = Present when disabled

### TableCell, added by the page
`[data-scope="date-picker"][data-part="table-cell"]`, a `<td>`
- `data-value` = The value of the item
- `data-selected` = Present when selected
- `data-view` = "day" or "month" or "year"
- `data-week-index`
- `data-type` = The type of the item
- `data-disabled` = Present when disabled

### TableCellTrigger, added by the page
`[data-scope="date-picker"][data-part="table-cell-trigger"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-selectable`
- `data-selected` = Present when selected
- `data-value` = The value of the item
- `data-view` = "day" or "month" or "year"
- `data-today` = Present when the date represents today
- `data-focus` = Present when focused
- `data-unavailable` = Present when the date is unavailable based on the min and max date
- `data-range-start` = Present when is the start of a range
- `data-range-end` = Present when is the end of a range
- `data-in-range` = Present when is within the range
- `data-outside-range` = Present when is outside the range
- `data-weekend` = Present when is a weekend day
- `data-in-hover-range` = Present when in hovered range
- `data-hover-range-start` = Present when is the start of the hovered range
- `data-hover-range-end` = Present when is the end of the hovered range

## Props of DatePicker.Root

- `value` (`string[]`): The chosen dates, such as ["2026-12-24"]. A range has two. A form gets them separated by commas.
- `open` (`boolean`): The controlled open state of the date picker
- `view` (`DateView`): The view of the calendar
- `focusedValue` (`string`): The date that the calendar shows and the keyboard starts from.
- `disabled` (`boolean`): Whether the calendar is disabled.
- `invalid` (`boolean`): Whether the date picker is invalid
- `readOnly` (`boolean`): Whether the calendar is read-only.
- `required` (`boolean`): Whether the date picker is required
- `name` (`string`): The `name` attribute of the input element.
- `min` (`string`): The first date that can be chosen.
- `max` (`string`): The last date that can be chosen.
- `unavailableDates` (`string[]`): Dates in between that cannot be chosen. To load them, listen to onVisibleRangeChange.
- `selectionMode` (`SelectionMode`, default "single"): The selection mode of the calendar. - `single` - only one date can be selected - `multiple` - multiple dates can be selected - `range` - a range of dates can be selected
- `maxSelectedDates` (`number`): The maximum number of dates that can be selected. This is only applicable when `selectionMode` is `multiple`.
- `closeOnSelect` (`boolean`, default true): Whether the calendar should close after the date selection is complete. This is ignored when the selection mode is `multiple`.
- `openOnClick` (`boolean`, default false): Whether to open the calendar when the input is clicked.
- `placeholder` (`string`): The placeholder text to display in the input.
- `locale` (`string`, default "en-US"): The locale (BCP 47 language tag) to use when formatting the date.
- `timeZone` (`string`, default "UTC"): The time zone to use
- `startOfWeek` (`number`): The first day of the week. `0` - Sunday `1` - Monday `2` - Tuesday `3` - Wednesday `4` - Thursday `5` - Friday `6` - Saturday
- `fixedWeeks` (`boolean`): Whether the calendar should have a fixed number of weeks. This renders the calendar with 6 weeks instead of 5 or 6.
- `showWeekNumbers` (`boolean`): Whether to show the week number column in the day view.
- `outsideDaySelectable` (`boolean`, default false): Whether day outside the visible range can be selected.
- `numOfMonths` (`number`): The number of months to display.
- `minView` (`DateView`, default "day"): The minimum view of the calendar
- `maxView` (`DateView`, default "year"): The maximum view of the calendar
- `inline` (`boolean`): Whether to render the date picker inline
- `positioning` (`PositioningOptions`): The user provided options used to position the date picker content
- `onValueChange` (`(details: { value: string[]; valueAsString: string[]; view: "day" | "month" | "year" }) => void`): Called when dates are chosen or typed. valueAsString is what the fields show.
- `onOpenChange` (`(details: { open: boolean; value: string[] }) => void`): Called when the calendar opens or closes.
- `onViewChange` (`((details: { view: DateView }) => void)`): Function called when the view changes.
- `onFocusChange` (`(details: { focusedValue: string; value: string[] }) => void`): Called when the highlighted date changes.
- `onVisibleRangeChange` (`(details: { view: "day" | "month" | "year"; visibleRange: { start: string; end: string } }) => void`): Called when another month, year or decade is shown.

## Keyboard, built in

- ArrowLeft: Moves focus to the previous day within the current week.
- ArrowRight: Moves focus to the next day within the current week.
- ArrowUp: Moves focus to the same day of the week in the previous week.
- ArrowDown: Moves focus to the same day of the week in the next week.
- Home: Moves focus to the first day of the current month.
- End: Moves focus to the last day of the current month.
- PageUp: Moves focus to the same day of the month in the previous month.
- PageDown: Moves focus to the same day of the month in the next month.
- Enter: Selects the focused date and closes the date picker.
- Esc: Closes the date picker without selecting any date.
