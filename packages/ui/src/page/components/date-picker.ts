import { connect, machine, parse, type DateRangePreset, type DateValue, type DateView } from "@zag-js/date-picker";
import { datePicker as definition } from "../../definitions.ts";
import type { Api, Generated, ItemProps, PartContext, Props } from "../behavior.ts";
import { defineHost } from "../host.ts";

const COLUMNS = 4;

const toIso = (date: DateValue): string => date.toString();
const toIsoList = (dates: readonly DateValue[]): string[] => dates.map(toIso);

/** Parts outside a View belong to whatever view is shown, so one set of them is enough for days, months and years. */
const viewOf = ({ api, item }: PartContext): DateView => (item["view"] as DateView | undefined) ?? api["view"];
const inView = (getter: string) => (context: PartContext): Props => context.api[getter]({ view: viewOf(context) });

/** The weeks of the month that is `index` months after the first visible one. */
const monthAt = (api: Api, { index = 0 }: { index?: number }) =>
  (index === 0 ? { weeks: api["weeks"], visibleRange: api["visibleRange"], visibleRangeText: api["visibleRangeText"] } : api["getOffset"]({ months: index }));

function fillTable(context: PartContext): readonly Generated[] | null {
  const { api, item } = context;
  const view = viewOf(context);
  const isVisible = (api["open"] || api["inline"]) && view === api["view"];
  if (!isVisible) return null;
  return view === "day" ? dayTable(api, item) : cellTable(api, view);
}

function dayTable(api: Api, item: ItemProps): Generated[] {
  const view = { view: "day" };
  const { weeks, visibleRange } = monthAt(api, item) as { weeks: DateValue[][]; visibleRange: unknown };
  const withNumbers = api["showWeekNumbers"] as boolean;
  const header = (api["weekDays"] as { short: string; long: string }[]).map(({ short, long }): Generated => ({
    tag: "th", props: { ...api["getTableHeaderProps"](view), scope: "col", "aria-label": long }, text: short,
  }));
  const rows = weeks.map((week, weekIndex): Generated => ({
    tag: "tr",
    props: api["getTableRowProps"](view),
    children: [
      ...(withNumbers ? [{ tag: "th", props: api["getWeekNumberCellProps"]({ weekIndex, week }), text: String(api["getWeekNumber"](week)) }] : []),
      ...week.map(value => cell(
        api["getDayTableCellProps"]({ value, visibleRange }), api["getDayTableCellTriggerProps"]({ value, visibleRange }), String(value.day),
      )),
    ],
  }));
  return [
    {
      tag: "thead",
      props: api["getTableHeadProps"](view),
      children: [{
        tag: "tr",
        props: api["getTableRowProps"](view),
        children: [...(withNumbers ? [{ tag: "th", props: api["getWeekNumberHeaderCellProps"](view) }] : []), ...header],
      }],
    },
    { tag: "tbody", props: api["getTableBodyProps"](view), children: rows },
  ];
}

function cellTable(api: Api, view: "month" | "year"): Generated[] {
  const name = view === "month" ? "Month" : "Year";
  const grid = api[`get${name}sGrid`]({ columns: COLUMNS, format: "short" }) as { label: string; value: number; disabled?: boolean }[][];
  return [{
    tag: "tbody",
    props: api["getTableBodyProps"]({ view }),
    children: grid.map(row => ({
      tag: "tr",
      props: api["getTableRowProps"]({ view }),
      children: row.map(({ label, value, disabled }) => {
        const given = { value, disabled, columns: COLUMNS };
        const { colspan: _, ...cellProps } = api[`get${name}TableCellProps`](given) as Props;
        return cell(cellProps, api[`get${name}TableCellTriggerProps`](given), label);
      }),
    })),
  }];
}

const cell = (props: Props, triggerProps: Props, text: string): Generated =>
  ({ tag: "td", props, children: [{ tag: "div", props: triggerProps, text }] });

function rangeText(context: PartContext): string {
  const { api, item } = context;
  const { start, end, formatted } = monthAt(api, item).visibleRangeText as { start: string; end: string; formatted?: string };
  return item["index"] === undefined && start !== end ? formatted ?? start : start;
}

const options = (choices: readonly { label: string; value: number; disabled?: boolean }[]): Generated[] =>
  choices.map(({ label, value, disabled }) => ({ tag: "option", props: { value: String(value), disabled }, text: label }));

/** Either the name of a preset, such as "last7Days", or dates with a slash between start and end. */
function presetValue(value: string): DateRangePreset | DateValue[] {
  return /^\d/.test(value) ? value.split("/").map(date => parse(date)) : value as DateRangePreset;
}

const parseOptional = (date: unknown): DateValue | undefined => (date === undefined ? undefined : parse(date as string));

defineHost({
  definition,
  machine,
  connect,
  settings: ({ min, max, unavailableDates }) => {
    const unavailable = new Set(unavailableDates as string[] | undefined);
    return {
      min: parseOptional(min),
      max: parseOptional(max),
      isDateUnavailable: (date: DateValue) => unavailable.has(toIso(date)),
    };
  },
  conversions: {
    value: { toMachine: (dates: string[]) => dates.map(date => parse(date)), toPlain: toIsoList },
    focusedValue: { toMachine: (date: string) => parse(date), toPlain: toIso },
    visibleRange: { toPlain: ({ start, end }) => ({ start: toIso(start), end: toIso(end) }) },
  },
  parts: {
    // The visible field holds the date as people write it. A form gets it in the same format as from a native field.
    input: ({ api, item }) => ({ ...api["getInputProps"](item), name: undefined }),
    hiddenInput: ({ api, host }) => ({
      type: "hidden",
      name: host.machine.service.prop("name"),
      disabled: api["disabled"],
      value: toIsoList(api["value"]).join(","),
    }),
    table: context => {
      const view = viewOf(context);
      return context.api["getTableProps"]({ view, id: `${view}-${context.item["index"] ?? 0}`, ...(view === "day" ? {} : { columns: COLUMNS }) });
    },
    view: ({ api, item }) => api["getViewProps"](item),
    viewControl: inView("getViewControlProps"),
    viewTrigger: inView("getViewTriggerProps"),
    prevTrigger: inView("getPrevTriggerProps"),
    nextTrigger: inView("getNextTriggerProps"),
    presetTrigger: ({ api, item }) => api["getPresetTriggerProps"]({ value: presetValue(item["value"] as string) }),
  },
  text: { rangeText },
  form: { values: ["value", "focusedValue"], controls: ["input"] },
  fill: {
    table: fillTable,
    monthSelect: ({ api }) => options(api["getMonths"]()),
    yearSelect: ({ api }) => options(api["getYears"]()),
  },
});
