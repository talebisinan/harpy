/** Types only. The code behind them belongs to the page. */
export type { Props as AccordionProps } from "@zag-js/accordion";
export type { Props as AvatarProps } from "@zag-js/avatar";
export type { Props as CarouselProps } from "@zag-js/carousel";
export type { Props as CheckboxProps } from "@zag-js/checkbox";
export type { Props as ClipboardProps } from "@zag-js/clipboard";
export type { Props as CollapsibleProps } from "@zag-js/collapsible";
export type { Props as DialogProps } from "@zag-js/dialog";
export type { Props as DrawerProps } from "@zag-js/drawer";
export type { Props as EditableProps } from "@zag-js/editable";
export type { Props as HoverCardProps } from "@zag-js/hover-card";
export type { Props as ListboxProps } from "@zag-js/listbox";
export type { Props as MenuProps } from "@zag-js/menu";
export type { Props as NavigationMenuProps } from "@zag-js/navigation-menu";
export type { Props as PaginationProps } from "@zag-js/pagination";
export type { Props as PasswordInputProps } from "@zag-js/password-input";
export type { Props as PinInputProps } from "@zag-js/pin-input";
export type { Props as PopoverProps } from "@zag-js/popover";
export type { Props as ProgressProps } from "@zag-js/progress";
export type { Props as RadioGroupProps } from "@zag-js/radio-group";
export type { Props as RatingGroupProps } from "@zag-js/rating-group";
export type { Props as ScrollAreaProps } from "@zag-js/scroll-area";
export type { Props as SelectProps } from "@zag-js/select";
export type { Props as SliderProps } from "@zag-js/slider";
export type { Props as SplitterProps } from "@zag-js/splitter";
export type { Props as StepsProps } from "@zag-js/steps";
export type { Props as SwitchProps } from "@zag-js/switch";
export type { Props as TabsProps } from "@zag-js/tabs";
export type { Props as TagsInputProps } from "@zag-js/tags-input";
export type { Props as ToggleGroupProps } from "@zag-js/toggle-group";
export type { Props as TooltipProps } from "@zag-js/tooltip";

import type { Props as ZagColorPickerProps } from "@zag-js/color-picker";
import type { Props as ZagComboboxProps } from "@zag-js/combobox";
import type { DateView, Props as ZagDatePickerProps } from "@zag-js/date-picker";
import type { FileError, Props as ZagFileUploadProps } from "@zag-js/file-upload";
import type { Props as ZagNumberInputProps } from "@zag-js/number-input";
import type { Props as ZagToggleProps } from "@zag-js/toggle";
import type { Props as ZagTreeViewProps } from "@zag-js/tree-view";

type Replace<Original, Replacement> = Omit<Original, keyof Replacement> & Replacement;

/** Colors are strings: any CSS color going in, hex coming out. */
export type ColorPickerProps = Replace<ZagColorPickerProps, {
  value?: string;
  /** `valueAsString` follows the chosen format. */
  onValueChange?: (details: { value: string; valueAsString: string }) => void;
  onValueChangeEnd?: (details: { value: string; valueAsString: string }) => void;
  onOpenChange?: (details: { open: boolean; value: string }) => void;
}>;

export interface ComboboxProps extends ZagComboboxProps {
  /** How the page narrows down the options while the person types. Use "none" to do it in the feature. */
  filter?: "contains" | "startsWith" | "none";
  /** Whether a form gets the text of the choice or its value. With `multiple` it is the values unless you ask for the text. */
  formValue?: "text" | "value";
}

export interface NumberInputProps extends ZagNumberInputProps {
  /** Whether `value` and what a form gets are the text that is shown or a plain number such as "1234.5". */
  valueFormat?: "text" | "number";
}

export interface ToggleProps extends Omit<ZagToggleProps, "onPressedChange"> {
  onPressedChange?: (details: { pressed: boolean }) => void;
}

export interface FieldProps {
  invalid?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
}

export interface ToastProps {
  open?: boolean;
  /** Called once the toast has left the screen, including its animation. */
  onOpenChange?: (details: { open: boolean }) => void;
  /** Anything you like. "error" interrupts screen readers. */
  type?: string;
  /** In milliseconds. Pauses while the pointer or the focus is on a toast. 0 keeps it. */
  duration?: number;
}

export interface ToastRegionProps {
  /** What screen readers call the region. */
  label?: string;
}

/** Dates are strings such as "2026-12-24", like in `<input type="date">`. */
export type DatePickerProps = Replace<ZagDatePickerProps, {
  value?: string[];
  focusedValue?: string;
  min?: string;
  max?: string;
  /** Dates that cannot be chosen. */
  unavailableDates?: string[];
  onValueChange?: (details: { value: string[]; valueAsString: string[]; view: DateView }) => void;
  onFocusChange?: (details: { focusedValue: string; value: string[]; valueAsString: string[]; view: DateView }) => void;
  onOpenChange?: (details: { open: boolean; value: string[] }) => void;
  onVisibleRangeChange?: (details: { view: DateView; visibleRange: { start: string; end: string } }) => void;
}>;

/** What a feature gets to know about a file. */
export interface FileDetails {
  /** Goes to FileUpload.Item. */
  id: string;
  name: string;
  /** In bytes. */
  size: number;
  type: string;
  /** A feature in the browser reads the file with `fetch(url)`. It works until the file is removed or the page is left. */
  url: string;
}
export interface RejectedFileDetails extends FileDetails {
  errors: FileError[];
}

export type FileUploadProps = Replace<ZagFileUploadProps, {
  onFileChange?: (details: { acceptedFiles: FileDetails[]; rejectedFiles: RejectedFileDetails[] }) => void;
}>;

export type TreeViewProps = Replace<ZagTreeViewProps, {
  /** Whether F2 renames an entry. */
  renamable?: boolean;
  onExpandedChange?: (details: { expandedValue: string[] }) => void;
  onSelectionChange?: (details: { selectedValue: string[] }) => void;
  onCheckedChange?: (details: { checkedValue: string[] }) => void;
  onRenameComplete?: (details: { value: string; label: string }) => void;
}>;
