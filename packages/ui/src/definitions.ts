import type * as Zag from "./zag-props.ts";
import { define, part } from "./definition.ts";

/** Settings of everything that can be part of a form. */
const FORM = ["disabled", "invalid", "readOnly", "required", "name", "form"] as const;
const OPEN = { open: "onOpenChange" } as const;
const VALUE = { value: "onValueChange" } as const;

export const accordion = define<Zag.AccordionProps>()({
  scope: "accordion",
  summary: "Sections that open and close under their headings.",
  parts: {
    root: part("div"),
    item: part("div", ["value", "disabled?"]),
    itemTrigger: part("button"),
    itemIndicator: part("span"),
    itemContent: part("div"),
  },
  state: VALUE,
  options: ["multiple", "collapsible", "orientation", "disabled"],
  events: [],
});

export const avatar = define<Zag.AvatarProps>()({
  scope: "avatar",
  summary: "A picture of a person, with a fallback until it has loaded or when it cannot load.",
  parts: { root: part("span"), image: part("img"), fallback: part("span") },
  state: {},
  options: [],
  events: ["onStatusChange"],
});

export const carousel = define<Zag.CarouselProps>()({
  scope: "carousel",
  summary: "Slides that scroll by. The first Item has index 0.",
  parts: {
    root: part("div"),
    control: part("div"),
    prevTrigger: part("button"),
    nextTrigger: part("button"),
    autoplayTrigger: part("button"),
    itemGroup: part("div"),
    item: part("div", ["index"]),
    indicatorGroup: part("div"),
    indicator: part("button", ["index"]),
    progressText: part("span"),
  },
  state: { page: "onPageChange" },
  options: ["slidesPerPage", "slidesPerMove", "spacing", "padding", "loop", "autoplay", "allowMouseDrag", "autoSize", "snapType", "orientation"],
  events: ["onAutoplayStatusChange"],
});

export const checkbox = define<Zag.CheckboxProps>()({
  scope: "checkbox",
  summary: "Turns one choice on or off, or shows a mix with checked=\"indeterminate\".",
  parts: {
    root: part("label", [], { includes: "hiddenInput" }),
    control: part("span"),
    indicator: part("span"),
    label: part("span"),
  },
  state: { checked: "onCheckedChange" },
  options: [...FORM, "value"],
  events: [],
});

export const clipboard = define<Zag.ClipboardProps>()({
  scope: "clipboard",
  summary: "Copies a text and says so for a moment.",
  parts: {
    root: part("div"),
    label: part("label"),
    control: part("div"),
    input: part("input"),
    trigger: part("button"),
    indicator: part("span", ["copied"]),
  },
  state: VALUE,
  options: ["timeout"],
  events: ["onStatusChange"],
});

export const collapsible = define<Zag.CollapsibleProps>()({
  scope: "collapsible",
  summary: "One area that opens and closes.",
  parts: { root: part("div"), trigger: part("button"), indicator: part("span"), content: part("div") },
  state: OPEN,
  options: ["disabled", "collapsedHeight", "collapsedWidth"],
  events: [],
});

const LIST_PARTS = {
  itemGroup: part("div"),
  itemGroupLabel: part("div"),
  item: part("div", ["value", "label?", "disabled?"]),
  itemText: part("span"),
  itemIndicator: part("span"),
} as const;

export const colorPicker = define<Zag.ColorPickerProps>()({
  scope: "color-picker",
  summary: "A color chosen in an area, with sliders, by typing or from swatches. A Swatch without a value shows the chosen color.",
  parts: {
    root: part("div", [], { includes: "hiddenInput" }),
    label: part("label"),
    control: part("div"),
    trigger: part("button"),
    valueText: part("span"),
    positioner: part("div"),
    content: part("div"),
    area: part("div"),
    areaBackground: part("div"),
    areaThumb: part("div"),
    channelSlider: part("div", ["channel", "orientation?"]),
    channelSliderLabel: part("span"),
    channelSliderValueText: part("span"),
    channelSliderTrack: part("div"),
    channelSliderThumb: part("div"),
    channelInput: part("input", ["channel"]),
    transparencyGrid: part("div"),
    swatchGroup: part("div"),
    swatchTrigger: part("button", ["value", "disabled?"]),
    swatch: part("span", ["value?"]),
    swatchIndicator: part("span"),
    eyeDropperTrigger: part("button"),
    formatTrigger: part("button"),
    formatSelect: part("select"),
  },
  state: { value: "onValueChange", open: "onOpenChange", format: "onFormatChange" },
  options: ["disabled", "invalid", "readOnly", "required", "name", "closeOnSelect", "openAutoFocus", "inline", "positioning"],
  events: ["onValueChangeEnd"],
  topLayer: ["positioner"],
});

export const combobox = define<Zag.ComboboxProps>()({
  scope: "combobox",
  summary: "A text field that suggests options. It filters them by what was typed unless filter is \"none\".",
  parts: {
    root: part("div"),
    label: part("label"),
    control: part("div"),
    input: part("input"),
    trigger: part("button"),
    clearTrigger: part("button"),
    positioner: part("div"),
    content: part("div"),
    list: part("div"),
    empty: part("div"),
    ...LIST_PARTS,
  },
  state: { value: "onValueChange", inputValue: "onInputValueChange", open: "onOpenChange" },
  options: [
    ...FORM, "filter", "multiple", "closeOnSelect", "openOnClick", "allowCustomValue", "inputBehavior",
    "selectionBehavior", "loopFocus", "placeholder", "positioning", "loading", "formValue",
  ],
  events: ["onHighlightChange"],
  topLayer: ["positioner"],
});

const DIALOG_PARTS = {
  trigger: part("button"),
  backdrop: part("div"),
  positioner: part("div"),
  content: part("div"),
  title: part("h2"),
  description: part("div"),
  closeTrigger: part("button"),
} as const;

export const datePicker = define<Zag.DatePickerProps>()({
  scope: "date-picker",
  summary: "One date, several or a range, typed or chosen from a calendar. Table and RangeText fill themselves. Dates are strings such as \"2026-12-24\".",
  parts: {
    root: part("div", [], { includes: "hiddenInput" }),
    label: part("label", ["index?"]),
    control: part("div"),
    input: part("input", ["index?"]),
    trigger: part("button"),
    clearTrigger: part("button"),
    positioner: part("div"),
    content: part("div"),
    view: part("div", ["view"]),
    viewControl: part("div"),
    prevTrigger: part("button"),
    viewTrigger: part("button"),
    rangeText: part("span", ["index?"]),
    nextTrigger: part("button"),
    monthSelect: part("select"),
    yearSelect: part("select"),
    table: part("table", ["index?"]),
    presetTrigger: part("button", ["value"]),
  },
  generated: {
    tableHead: "thead", tableBody: "tbody", tableRow: "tr", tableHeader: "th", tableCell: "td", tableCellTrigger: "div",
  },
  state: { value: "onValueChange", open: "onOpenChange", view: "onViewChange", focusedValue: "onFocusChange" },
  options: [
    "disabled", "invalid", "readOnly", "required", "name", "min", "max", "unavailableDates", "selectionMode", "maxSelectedDates",
    "closeOnSelect", "openOnClick", "placeholder", "locale", "timeZone", "startOfWeek", "fixedWeeks", "showWeekNumbers",
    "outsideDaySelectable", "numOfMonths", "minView", "maxView", "inline", "positioning",
  ],
  events: ["onVisibleRangeChange"],
  topLayer: ["positioner"],
});

export const dialog = define<Zag.DialogProps>()({
  scope: "dialog",
  summary: "A window over the page. AlertDialog is the same with a role that asks for an answer.",
  parts: DIALOG_PARTS,
  state: OPEN,
  options: ["modal", "closeOnEscape", "closeOnInteractOutside", "preventScroll", "trapFocus", "restoreFocus"],
  events: [],
  topLayer: ["backdrop", "positioner"],
});

export const drawer = define<Zag.DrawerProps>()({
  scope: "drawer",
  summary: "A panel that slides in from an edge and can be swiped away.",
  parts: { ...DIALOG_PARTS, grabber: part("div"), grabberIndicator: part("div") },
  state: OPEN,
  options: ["swipeDirection", "modal", "closeOnEscape", "closeOnInteractOutside", "preventScroll", "trapFocus", "restoreFocus"],
  events: [],
  topLayer: ["backdrop", "positioner"],
});

export const editable = define<Zag.EditableProps>()({
  scope: "editable",
  summary: "Text that turns into a field when it is edited.",
  parts: {
    root: part("div"),
    label: part("label"),
    area: part("div"),
    preview: part("span"),
    input: part("input"),
    control: part("div"),
    editTrigger: part("button"),
    submitTrigger: part("button"),
    cancelTrigger: part("button"),
  },
  state: { value: "onValueChange", edit: "onEditChange" },
  options: [...FORM, "activationMode", "submitMode", "selectOnFocus", "autoResize", "maxLength", "placeholder"],
  events: ["onValueCommit", "onValueRevert"],
});

export const field = define<Zag.FieldProps>()({
  scope: "field",
  summary: "Connects a control with its label, description and error: a native input, textarea or select as Control, or another component such as Select.",
  parts: {
    root: part("div"),
    label: part("label"),
    control: part("input"),
    description: part("div"),
    errorMessage: part("div"),
  },
  state: {},
  options: ["invalid", "disabled", "readOnly", "required"],
  events: [],
});

const ARROW_PARTS = { arrow: part("div"), arrowTip: part("div") } as const;

export const fileUpload = define<Zag.FileUploadProps>()({
  scope: "file-upload",
  summary: "Files that are dropped or picked. Render one Item per file that onFileChange reports, with the id of the file.",
  parts: {
    root: part("div", [], { includes: "hiddenInput" }),
    label: part("label"),
    dropzone: part("div"),
    trigger: part("button"),
    clearTrigger: part("button"),
    itemGroup: part("ul"),
    item: part("li", ["id"]),
    itemPreview: part("div"),
    itemPreviewImage: part("img"),
    itemName: part("span"),
    itemSizeText: part("span"),
    itemDeleteTrigger: part("button"),
  },
  state: {},
  options: [
    "disabled", "invalid", "readOnly", "required", "name", "accept", "maxFiles", "maxFileSize", "minFileSize", "allowDrop",
    "directory", "capture", "locale",
  ],
  events: ["onFileChange"],
});

export const hoverCard = define<Zag.HoverCardProps>()({
  scope: "hover-card",
  summary: "A preview shown while the pointer rests on a link.",
  parts: { trigger: part("a"), positioner: part("div"), content: part("div"), ...ARROW_PARTS },
  state: OPEN,
  options: ["openDelay", "closeDelay", "positioning", "disabled"],
  events: [],
  topLayer: ["positioner"],
});

export const listbox = define<Zag.ListboxProps>()({
  scope: "listbox",
  summary: "Options that are always visible, for choosing one or several.",
  parts: { root: part("div"), label: part("span"), content: part("div"), ...LIST_PARTS },
  state: VALUE,
  options: ["selectionMode", "orientation", "loopFocus", "disabled", "deselectable", "selectOnHighlight", "typeahead"],
  events: ["onHighlightChange"],
});

export const menu = define<Zag.MenuProps>()({
  scope: "menu",
  summary: "Commands behind a button, or behind a right click with ContextTrigger. Put a Menu.Root with a TriggerItem inside Content for a submenu.",
  parts: {
    trigger: part("button"),
    contextTrigger: part("div"),
    indicator: part("span"),
    positioner: part("div"),
    content: part("div"),
    item: part("div", ["value", "disabled?", "closeOnSelect?"], { events: ["onSelect"] }),
    checkboxItem: part("div", ["value", "checked", "disabled?", "closeOnSelect?"], { events: ["onCheckedChange"] }),
    radioItem: part("div", ["value", "checked", "disabled?", "closeOnSelect?"], { events: ["onCheckedChange"] }),
    triggerItem: part("div"),
    itemText: part("span"),
    itemIndicator: part("span"),
    itemGroup: part("div"),
    itemGroupLabel: part("div"),
    separator: part("div"),
    ...ARROW_PARTS,
  },
  state: OPEN,
  options: ["closeOnSelect", "loopFocus", "positioning", "typeahead"],
  events: ["onSelect", "onHighlightChange"],
  topLayer: ["positioner"],
});

export const navigationMenu = define<Zag.NavigationMenuProps>()({
  scope: "navigation-menu",
  summary: "Links of a site, some behind buttons that open a panel. Put all Content into one Viewport to share a panel that changes its size.",
  parts: {
    root: part("nav"),
    list: part("ul"),
    item: part("li", ["value", "disabled?"]),
    trigger: part("button"),
    itemIndicator: part("span"),
    link: part("a", ["value?", "current?"]),
    content: part("div", ["value?"]),
    indicator: part("div"),
    arrow: part("div"),
    viewportPositioner: part("div"),
    viewport: part("div"),
  },
  state: VALUE,
  options: ["openDelay", "closeDelay", "orientation", "disableClickTrigger", "disableHoverTrigger", "disablePointerLeaveClose"],
  events: [],
});

export const numberInput = define<Zag.NumberInputProps>()({
  scope: "number-input",
  summary: "A number that can be typed, stepped or dragged. Its value is a string, so that unfinished input survives.",
  parts: {
    root: part("div"),
    label: part("label"),
    control: part("div"),
    input: part("input"),
    decrementTrigger: part("button"),
    incrementTrigger: part("button"),
    scrubber: part("div"),
  },
  state: VALUE,
  options: [...FORM, "min", "max", "step", "largeStep", "smallStep", "allowMouseWheel", "clampValueOnBlur", "allowOverflow", "formatOptions", "locale", "valueFormat"],
  events: ["onValueInvalid", "onValueCommit"],
});

export const pagination = define<Zag.PaginationProps>()({
  scope: "pagination",
  summary: "Moves through the pages of a long list. List fills itself with an Item per page and an Ellipsis where pages are left out.",
  parts: {
    root: part("nav"),
    firstTrigger: part("button"),
    prevTrigger: part("button"),
    list: part("div"),
    item: part("button", ["page"]),
    ellipsis: part("span"),
    nextTrigger: part("button"),
    lastTrigger: part("button"),
  },
  state: { page: "onPageChange", pageSize: "onPageSizeChange" },
  options: ["count", "siblingCount", "boundaryCount"],
  events: [],
});

export const passwordInput = define<Zag.PasswordInputProps>()({
  scope: "password-input",
  summary: "A password with a button that shows it.",
  parts: {
    root: part("div"),
    label: part("label"),
    control: part("div"),
    input: part("input"),
    visibilityTrigger: part("button"),
    indicator: part("span"),
  },
  state: { visible: "onVisibilityChange" },
  options: ["disabled", "invalid", "readOnly", "required", "name", "autoComplete"],
  events: [],
});

export const pinInput = define<Zag.PinInputProps>()({
  scope: "pin-input",
  summary: "A short code with one field per character.",
  parts: {
    root: part("div", [], { includes: "hiddenInput" }),
    label: part("label"),
    control: part("div"),
    input: part("input", ["index"]),
  },
  state: VALUE,
  options: [...FORM, "type", "otp", "mask", "placeholder", "blurOnComplete", "selectOnFocus"],
  events: ["onValueComplete"],
});

export const popover = define<Zag.PopoverProps>()({
  scope: "popover",
  summary: "A small window next to the button that opens it.",
  parts: {
    trigger: part("button"),
    indicator: part("span"),
    anchor: part("div"),
    positioner: part("div"),
    content: part("div"),
    title: part("h2"),
    description: part("div"),
    closeTrigger: part("button"),
    ...ARROW_PARTS,
  },
  state: OPEN,
  options: ["modal", "autoFocus", "closeOnEscape", "closeOnInteractOutside", "positioning", "restoreFocus"],
  events: [],
  topLayer: ["positioner"],
});

export const progress = define<Zag.ProgressProps>()({
  scope: "progress",
  summary: "How far something is. A value of null means that nobody knows.",
  parts: { root: part("div"), label: part("span"), valueText: part("span"), track: part("div"), range: part("div") },
  state: VALUE,
  options: ["min", "max", "orientation", "formatOptions", "locale"],
  events: [],
});

export const radioGroup = define<Zag.RadioGroupProps>()({
  scope: "radio-group",
  summary: "One choice out of a few that are all visible.",
  parts: {
    root: part("div"),
    label: part("span"),
    item: part("label", ["value", "disabled?", "invalid?"], { includes: "itemHiddenInput" }),
    itemControl: part("span"),
    itemText: part("span"),
    indicator: part("div"),
  },
  state: VALUE,
  options: [...FORM, "orientation"],
  events: [],
});

export const ratingGroup = define<Zag.RatingGroupProps>()({
  scope: "rating-group",
  summary: "A rating in stars. The first Item has index 1.",
  parts: {
    root: part("div", [], { includes: "hiddenInput" }),
    label: part("span"),
    control: part("div"),
    item: part("span", ["index"]),
  },
  state: VALUE,
  options: [...FORM, "count", "allowHalf"],
  events: ["onHoverChange"],
});

export const scrollArea = define<Zag.ScrollAreaProps>()({
  scope: "scroll-area",
  summary: "An area with scrollbars of its own look. Give Viewport a height.",
  parts: {
    root: part("div"),
    viewport: part("div"),
    content: part("div"),
    scrollbar: part("div", ["orientation?"]),
    thumb: part("div"),
    corner: part("div"),
  },
  state: {},
  options: [],
  events: [],
});

export const select = define<Zag.SelectProps>()({
  scope: "select",
  summary: "One or several options out of a list that opens.",
  parts: {
    root: part("div", [], { includes: "hiddenSelect" }),
    label: part("label"),
    control: part("div"),
    trigger: part("button"),
    valueText: part("span", ["placeholder?"]),
    indicator: part("span"),
    clearTrigger: part("button"),
    positioner: part("div"),
    content: part("div"),
    ...LIST_PARTS,
  },
  state: { value: "onValueChange", open: "onOpenChange" },
  options: [...FORM, "multiple", "closeOnSelect", "deselectable", "loopFocus", "positioning", "autoComplete"],
  events: ["onHighlightChange"],
  topLayer: ["positioner"],
});

export const slider = define<Zag.SliderProps>()({
  scope: "slider",
  summary: "One or several numbers on a line. The value is a list with one number per Thumb.",
  parts: {
    root: part("div"),
    label: part("label"),
    valueText: part("span"),
    control: part("div"),
    track: part("div"),
    range: part("div"),
    thumb: part("div", ["index"], { includes: "hiddenInput" }),
  },
  state: VALUE,
  options: ["min", "max", "step", "largeStep", "minStepsBetweenThumbs", "orientation", "origin", "disabled", "readOnly", "invalid", "name", "form"],
  events: ["onValueChangeEnd"],
});

export const splitter = define<Zag.SplitterProps>()({
  scope: "splitter",
  summary: "Panels with handles between them. A ResizeTrigger names its neighbors, such as id=\"list:details\".",
  parts: {
    root: part("div"),
    panel: part("div", ["id"]),
    resizeTrigger: part("div", ["id", "disabled?"]),
    resizeTriggerIndicator: part("div"),
  },
  state: { size: "onResize" },
  options: ["panels", "orientation", "keyboardResizeBy"],
  events: ["onResizeEnd"],
});

export const steps = define<Zag.StepsProps>()({
  scope: "steps",
  summary: "A task in several steps. The first has index 0. Content with an index after the last step shows when all are done.",
  parts: {
    root: part("div"),
    list: part("div"),
    item: part("div", ["index"]),
    trigger: part("button"),
    indicator: part("span"),
    separator: part("div"),
    content: part("div", ["index"]),
    progress: part("div"),
    prevTrigger: part("button"),
    nextTrigger: part("button"),
  },
  state: { step: "onStepChange" },
  options: ["count", "linear", "orientation"],
  events: ["onStepComplete"],
});

export const switchDefinition = define<Zag.SwitchProps>()({
  scope: "switch",
  summary: "Turns a setting on or off at once.",
  parts: {
    root: part("label", [], { includes: "hiddenInput" }),
    control: part("span"),
    thumb: part("span"),
    label: part("span"),
  },
  state: { checked: "onCheckedChange" },
  options: [...FORM, "value"],
  events: [],
});

export const tabs = define<Zag.TabsProps>()({
  scope: "tabs",
  summary: "Views of which one is shown at a time.",
  parts: {
    root: part("div"),
    list: part("div"),
    trigger: part("button", ["value", "disabled?"]),
    indicator: part("div"),
    content: part("div", ["value"]),
  },
  state: VALUE,
  options: ["orientation", "activationMode", "loopFocus", "deselectable"],
  events: [],
});

export const tagsInput = define<Zag.TagsInputProps>()({
  scope: "tags-input",
  summary: "A list of short texts. Render one Item per entry of value with For.",
  parts: {
    root: part("div", [], { includes: "hiddenInput" }),
    label: part("label"),
    control: part("div"),
    item: part("div", ["index", "value", "disabled?"]),
    itemPreview: part("span"),
    itemText: part("span"),
    itemInput: part("input"),
    itemDeleteTrigger: part("button"),
    input: part("input"),
    clearTrigger: part("button"),
  },
  state: { value: "onValueChange", inputValue: "onInputValueChange" },
  options: [...FORM, "max", "maxLength", "addOnPaste", "allowDuplicates", "blurBehavior", "delimiter", "editable", "placeholder"],
  events: ["onValueInvalid"],
});

export const toast = define<Zag.ToastProps>()({
  scope: "toast",
  summary: "A short message that goes away by itself. Keep a list in state, render it in Toast.Region and remove an entry when it closes.",
  parts: {
    root: part("div"),
    title: part("div"),
    description: part("div"),
    actionTrigger: part("button"),
    closeTrigger: part("button"),
  },
  state: OPEN,
  options: ["type", "duration"],
  events: [],
});

export const toastRegion = define<Zag.ToastRegionProps>()({
  scope: "toast-region",
  summary: "The place where toasts appear.",
  parts: { root: part("div") },
  state: {},
  options: ["label"],
  events: [],
  topLayer: ["root"],
});

export const toggle = define<Zag.ToggleProps>()({
  scope: "toggle",
  summary: "A button that stays pressed.",
  parts: { root: part("button"), indicator: part("span") },
  state: { pressed: "onPressedChange" },
  options: ["disabled"],
  events: [],
});

export const toggleGroup = define<Zag.ToggleGroupProps>()({
  scope: "toggle-group",
  summary: "Buttons of which one or several stay pressed.",
  parts: { root: part("div"), item: part("button", ["value", "disabled?"]) },
  state: VALUE,
  options: ["multiple", "orientation", "loopFocus", "disabled", "deselectable"],
  events: [],
});

export const tooltip = define<Zag.TooltipProps>()({
  scope: "tooltip",
  summary: "A short hint for the element under the pointer or with the focus.",
  parts: { trigger: part("button"), positioner: part("div"), content: part("div"), ...ARROW_PARTS },
  state: OPEN,
  options: ["openDelay", "closeDelay", "interactive", "positioning", "disabled"],
  events: [],
  topLayer: ["positioner"],
});

export const treeView = define<Zag.TreeViewProps>()({
  scope: "tree-view",
  summary: "Entries inside entries, such as folders and files. Put a Branch or Item into BranchContent. Space checks an entry that has a NodeCheckbox.",
  parts: {
    root: part("div"),
    label: part("span"),
    tree: part("div"),
    branch: part("div", ["value", "label?", "disabled?"]),
    branchControl: part("div"),
    branchTrigger: part("span"),
    branchIndicator: part("span"),
    branchText: part("span"),
    branchContent: part("div"),
    branchIndentGuide: part("div"),
    item: part("div", ["value", "label?", "disabled?"]),
    itemText: part("span"),
    itemIndicator: part("span"),
    nodeCheckbox: part("span"),
    nodeRenameInput: part("input"),
  },
  state: { expandedValue: "onExpandedChange", selectedValue: "onSelectionChange", checkedValue: "onCheckedChange" },
  options: ["selectionMode", "expandOnClick", "typeahead", "renamable"],
  events: ["onRenameComplete"],
});

export const definitions = [
  accordion, avatar, carousel, checkbox, clipboard, collapsible, colorPicker, combobox, datePicker, dialog, drawer,
  editable, field, fileUpload, hoverCard, listbox, menu, navigationMenu, numberInput, pagination, passwordInput,
  pinInput, popover, progress, radioGroup, ratingGroup, scrollArea, select, slider, splitter, steps, switchDefinition,
  tabs, tagsInput, toast, toastRegion, toggle, toggleGroup, tooltip, treeView,
] as const;
