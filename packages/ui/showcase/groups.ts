/** The order of the page. The files are in `examples/`; what follows a name are further examples of the same component. */
export const GROUPS: Readonly<Record<string, readonly (readonly [name: string, ...more: string[]])[]>> = {
  "Plain pieces": [
    ["button"], ["badge"], ["icon"], ["text"], ["card", "card-scroll"], ["callout"], ["list"], ["timeline"], ["meter"], ["nav"],
    ["input-group"], ["skeleton"], ["spinner"], ["row"], ["stack"], ["grid"], ["layout", "layout-details"],
  ],
  "Choices": [
    ["checkbox"], ["switch", "switch-row"], ["radio-group", "radio-group-cards"], ["toggle"], ["toggle-group", "toggle-group-chips", "toggle-group-several"],
    ["select"], ["combobox"], ["listbox"], ["slider"], ["rating-group"],
  ],
  "Fields": [
    ["field", "field-controls"], ["number-input", "number-input-row"], ["password-input"], ["pin-input"], ["tags-input"], ["editable"],
    ["file-upload"], ["clipboard"], ["date-picker"], ["color-picker"],
  ],
  "Popups": [["dialog", "alert-dialog", "composition"], ["drawer"], ["popover"], ["menu", "context-menu"], ["tooltip"], ["hover-card"], ["toast"]],
  "Views": [
    ["tabs"], ["accordion"], ["collapsible"], ["steps"], ["pagination"], ["progress"], ["avatar"], ["navigation-menu"],
    ["tree-view"], ["carousel"], ["scroll-area"], ["splitter"],
  ],
};
