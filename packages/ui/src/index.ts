import { createComponent } from "./component.ts";
import * as definitions from "./definitions.ts";
import { createElement } from "./element.ts";
import * as elements from "./elements.ts";

export const Accordion = createComponent(definitions.accordion);
export const AlertDialog = createComponent(definitions.dialog, { role: "alertdialog" });
export const Avatar = createComponent(definitions.avatar);
export const Carousel = createComponent(definitions.carousel);
export const Checkbox = createComponent(definitions.checkbox);
export const Clipboard = createComponent(definitions.clipboard);
export const Collapsible = createComponent(definitions.collapsible);
export const ColorPicker = createComponent(definitions.colorPicker);
export const Combobox = createComponent(definitions.combobox);
export const DatePicker = createComponent(definitions.datePicker);
export const Dialog = createComponent(definitions.dialog);
export const Drawer = createComponent(definitions.drawer);
export const Editable = createComponent(definitions.editable);
export const Field = createComponent(definitions.field);
export const FileUpload = createComponent(definitions.fileUpload);
export const HoverCard = createComponent(definitions.hoverCard);
export const Listbox = createComponent(definitions.listbox);
export const Menu = createComponent(definitions.menu);
export const NavigationMenu = createComponent(definitions.navigationMenu);
export const NumberInput = createComponent(definitions.numberInput);
export const Pagination = createComponent(definitions.pagination);
export const PasswordInput = createComponent(definitions.passwordInput);
export const PinInput = createComponent(definitions.pinInput);
export const Popover = createComponent(definitions.popover);
export const Progress = createComponent(definitions.progress);
export const RadioGroup = createComponent(definitions.radioGroup);
export const RatingGroup = createComponent(definitions.ratingGroup);
export const ScrollArea = createComponent(definitions.scrollArea);
export const Select = createComponent(definitions.select);
export const Slider = createComponent(definitions.slider);
export const Splitter = createComponent(definitions.splitter);
export const Steps = createComponent(definitions.steps);
export const Switch = createComponent(definitions.switchDefinition);
export const Tabs = createComponent(definitions.tabs);
export const TagsInput = createComponent(definitions.tagsInput);
export const Toast = { ...createComponent(definitions.toast), Region: createComponent(definitions.toastRegion).Root };
export const Toggle = createComponent(definitions.toggle);
export const ToggleGroup = createComponent(definitions.toggleGroup);
export const Tooltip = createComponent(definitions.tooltip);
export const TreeView = createComponent(definitions.treeView);

// Plain elements with a look, which `@harpy/ui/style.css` gives them. They need no code on the page.
export const Badge = createElement(elements.badge);
export const Button = createElement(elements.button);
export const Callout = createElement(elements.callout);
export const Card = createElement(elements.card);
export const Grid = createElement(elements.grid);
export const Icon = createElement(elements.icon);
export const InputGroup = createElement(elements.inputGroup);
export const Layout = {
  Root: createElement(elements.layoutRoot),
  Sidebar: createElement(elements.layoutSidebar),
  Main: createElement(elements.layoutMain),
  Aside: createElement(elements.layoutAside),
  Back: createElement(elements.layoutBack),
};
export const List = { Root: createElement(elements.listRoot), Item: createElement(elements.listItem) };
export const Meter = { Root: createElement(elements.meterRoot), Segment: createElement(elements.meterSegment) };
export const Nav = {
  Root: createElement(elements.navRoot),
  Heading: createElement(elements.navHeading),
  Item: createElement(elements.navItem),
};
export const Row = createElement(elements.row);
export const Skeleton = createElement(elements.skeleton);
export const Spinner = createElement(elements.spinner);
export const Stack = createElement(elements.stack);
export const Text = createElement(elements.text);
export const Timeline = { Root: createElement(elements.timelineRoot), Item: createElement(elements.timelineItem) };

export type { ElementProps } from "./component.ts";
export type { FileDetails, RejectedFileDetails } from "./zag-props.ts";
