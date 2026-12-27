/** What the documentation of Zag.js leaves out, and what Harpy adds to it. */
type Texts = Record<string, string>;

/** Attributes that connect parts with each other. They say nothing about how a part should look. */
export const WIRING = new Set([
  "data-scope", "data-part", "data-ownedby", "data-controls", "data-uid", "data-ssr",
  "data-valuetext", "data-max", "data-close-on-select",
]);

const present = (when: string) => `Present when ${when}`;
const CHECKED = '"checked" | "unchecked"';
const OPEN = '"open" | "closed"';

const fieldState: Texts = {
  "data-invalid": present("invalid"),
  "data-disabled": present("disabled"),
  "data-required": present("required"),
  "data-readonly": present("read-only"),
};
const optionState: Texts = {
  "data-state": CHECKED,
  "data-highlighted": present("highlighted"),
  "data-disabled": present("disabled"),
};
const radioState: Texts = {
  "data-state": CHECKED,
  "data-disabled": present("disabled"),
  "data-invalid": present("invalid"),
  "data-focus": present("focused"),
  "data-focus-visible": present("focused with the keyboard"),
  "data-hover": present("hovered"),
  "data-orientation": '"horizontal" | "vertical"',
};

export const ADDED_ATTRIBUTES: Record<string, Record<string, Texts>> = {
  field: { root: fieldState, label: fieldState, control: fieldState, description: fieldState, errorMessage: fieldState },
  menu: {
    checkboxItem: { ...optionState, "data-type": '"checkbox"' },
    radioItem: { ...optionState, "data-type": '"radio"' },
    triggerItem: { "data-state": OPEN, "data-highlighted": present("highlighted") },
  },
  progress: { track: { "data-state": '"indeterminate" | "loading" | "complete"', "data-orientation": '"horizontal" | "vertical"' } },
  "radio-group": { item: radioState, itemControl: radioState, itemText: radioState },
  steps: {
    item: {
      "data-current": present("the step is the current one"),
      "data-complete": present("the step is done"),
      "data-incomplete": present("the step is still to come"),
    },
  },
  toast: { root: { "data-state": OPEN, "data-type": "Whatever the type prop is" } },
};

/** Parts that Zag.js documents under several names, depending on what they show. */
export const DOCUMENTED_AS: Record<string, Record<string, readonly string[]>> = {
  "date-picker": {
    tableCell: ["DayTableCell", "MonthTableCell", "YearTableCell", "WeekNumberCell", "WeekNumberHeaderCell"],
    tableCellTrigger: ["DayTableCellTrigger", "MonthTableCellTrigger", "YearTableCellTrigger"],
  },
};

type Described = Record<string, { type: string; description: string; defaultValue?: string }>;
const flag = (description: string) => ({ type: "boolean", description, defaultValue: "false" });

/** For components that Zag.js documents without these. */
export const COMMON_OPTIONS: Described = {
  disabled: flag("Whether it is disabled."),
  invalid: flag("Whether what was entered is wrong."),
  readOnly: flag("Whether it can only be read."),
  required: flag("Whether a form needs it."),
  name: { type: "string", description: "The name in a form." },
  form: { type: "string", description: "The id of the form it belongs to, if it is not inside one." },
};

export const ADDED_OPTIONS: Record<string, Described> = {
  "color-picker": {
    value: { type: "string", description: "The color. Takes any CSS color and reports hex, with two more digits if it is not opaque." },
    onValueChange: { type: "(details: { value: string; valueAsString: string }) => void", description: "Called while the color changes. valueAsString is in the chosen format." },
    onValueChangeEnd: { type: "(details: { value: string; valueAsString: string }) => void", description: "Called when the person lets go. Use it for anything expensive." },
    onOpenChange: { type: "(details: { open: boolean; value: string }) => void", description: "Called when it opens or closes." },
  },
  combobox: {
    filter: {
      type: '"contains" | "startsWith" | "none"',
      description: "How the page narrows down the options while the person types. Use \"none\" to do it in the feature with onInputValueChange.",
      defaultValue: '"contains"',
    },
    loading: flag("Whether options are still on their way. Screen readers hear about it."),
    formValue: {
      type: '"text" | "value"',
      description: "What a form gets: the text of the chosen option, such as \"Germany\", or its value, such as \"de\". "
        + "With multiple, a form gets one entry per choice, and it is the value unless you ask for the text. "
        + "Where allowCustomValue lets people write something of their own, a form gets what they wrote, with multiple as one more entry.",
      defaultValue: '"text", or "value" with multiple',
    },
  },
  "number-input": {
    valueFormat: {
      type: '"text" | "number"',
      description: "How value, the handlers and a form write the number. \"text\" is what the field shows, such as \"1.234,50 €\", so a start value is read as people write it in that locale. "
        + "\"number\" is a plain number such as \"1234.5\", whatever locale and formatOptions make of it on the screen. Use it whenever a program reads the number. "
        + "To show numbers as in the locale without any other wish, set formatOptions to {}.",
      defaultValue: '"text"',
    },
  },
  "date-picker": {
    value: { type: "string[]", description: "The chosen dates, such as [\"2026-12-24\"]. A range has two. A form gets them separated by commas." },
    focusedValue: { type: "string", description: "The date that the calendar shows and the keyboard starts from." },
    min: { type: "string", description: "The first date that can be chosen." },
    max: { type: "string", description: "The last date that can be chosen." },
    unavailableDates: { type: "string[]", description: "Dates in between that cannot be chosen. To load them, listen to onVisibleRangeChange." },
    onValueChange: {
      type: "(details: { value: string[]; valueAsString: string[]; view: \"day\" | \"month\" | \"year\" }) => void",
      description: "Called when dates are chosen or typed. valueAsString is what the fields show.",
    },
    onFocusChange: { type: "(details: { focusedValue: string; value: string[] }) => void", description: "Called when the highlighted date changes." },
    onOpenChange: { type: "(details: { open: boolean; value: string[] }) => void", description: "Called when the calendar opens or closes." },
    onVisibleRangeChange: {
      type: "(details: { view: \"day\" | \"month\" | \"year\"; visibleRange: { start: string; end: string } }) => void",
      description: "Called when another month, year or decade is shown.",
    },
  },
  "file-upload": {
    onFileChange: {
      type: "(details: { acceptedFiles: FileDetails[]; rejectedFiles: (FileDetails & { errors: string[] })[] }) => void",
      description: "Called when files are added or removed. FileDetails is { id: string; name: string; size: number; type: string; url: string }. "
        + "A feature in the browser reads a file with fetch(url). A feature on the server gets files through a form with enctype=\"multipart/form-data\".",
    },
  },
  field: {
    invalid: flag("Shows the ErrorMessage and marks the control. Like the next three, it also counts for a component inside, such as a Select, unless that has an option of its own."),
    disabled: flag("Whether the control is disabled."),
    readOnly: flag("Whether the control can only be read."),
    required: flag("Whether the control must be filled in."),
  },
  toast: {
    open: { type: "boolean", description: "Whether the toast is visible. Set it to false to close the toast early.", defaultValue: "true" },
    onOpenChange: { type: "(details: { open: boolean }) => void", description: "Called when the toast has left the screen, after its animation. Remove it from your list here." },
    type: { type: "string", description: "Any name, for styling. \"error\" also interrupts screen readers." },
    duration: { type: "number", description: "Milliseconds until it closes. Waits while the pointer or the focus is on it. 0 keeps it open.", defaultValue: "5000" },
  },
  "tree-view": {
    renamable: flag("Whether F2 renames an entry. Put a NodeRenameInput next to its text and change the name in onRenameComplete."),
    onExpandedChange: { type: "(details: { expandedValue: string[] }) => void", description: "Called when a branch opens or closes. Load its entries here if they are missing." },
    onSelectionChange: { type: "(details: { selectedValue: string[] }) => void", description: "Called when other entries are selected." },
    onCheckedChange: { type: "(details: { checkedValue: string[] }) => void", description: "Called when a NodeCheckbox is clicked." },
    onRenameComplete: { type: "(details: { value: string; label: string }) => void", description: "Called with the new name. Nothing changes until you change it." },
  },
  toggle: {
    onPressedChange: { type: "(details: { pressed: boolean }) => void", description: "Called when it is pressed or released." },
  },
};

/** Attributes that only the default style knows, for the Root of a component. */
export const LOOKS: Record<string, Texts> = {
  dialog: { 'data-size="large"': "on Content, a wider window" },
  avatar: { 'data-size="small" | "large"': "another size" },
  "number-input": { 'data-variant="row"': "the label on one side, the number on the other" },
  progress: { 'data-size="small" | "large"': "a thinner or thicker bar", "data-tone": "the color of a meaning, such as `danger`" },
  "radio-group": { 'data-variant="cards"': "each choice on a card, with room for a description" },
  switch: { 'data-variant="row"': "the label on one side, the switch on the other" },
  toast: { "data-tone": "the color of a meaning, such as `danger`" },
  "toggle-group": { 'data-variant="chips"': "apart from each other, for filters", "data-tone": "what is chosen is filled with the color of a meaning, such as `accent` where several can be chosen" },
};
