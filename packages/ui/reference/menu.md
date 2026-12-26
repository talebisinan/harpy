# Menu

Commands behind a button, or behind a right click with ContextTrigger. Put a Menu.Root with a TriggerItem inside Content for a submenu.

Page code: `@harpy/ui/page/menu`

## Example

```tsx
import { createState } from "@harpy/harpy";
import { Menu } from "@harpy/ui";

export default () => {
  const last = createState("Nothing yet");
  const wrap = createState(false);
  return (
    <>
      <Menu.Root onSelect={({ value }) => last.set(value)}>
        <Menu.Trigger>Edit <Menu.Indicator /></Menu.Trigger>
        <Menu.Positioner>
          <Menu.Content>
            <Menu.Item value="copy">Copy</Menu.Item>
            <Menu.Item value="paste" disabled>Paste</Menu.Item>
            <Menu.CheckboxItem value="wrap" checked={wrap} onCheckedChange={({ checked }) => wrap.set(checked)}>
              <Menu.ItemIndicator /> <Menu.ItemText>Wrap lines</Menu.ItemText>
            </Menu.CheckboxItem>
            <Menu.Separator />
            <Menu.Root>
              <Menu.TriggerItem>Share</Menu.TriggerItem>
              <Menu.Positioner>
                <Menu.Content>
                  <Menu.Item value="mail" onSelect={() => last.set("Mailed")}>Mail</Menu.Item>
                  <Menu.Item value="link">Link</Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Menu.Root>
          </Menu.Content>
        </Menu.Positioner>
      </Menu.Root>
      <output>{last}</output>
    </>
  );
};
```

```tsx
import { createState } from "@harpy/harpy";
import { Menu } from "@harpy/ui";

export default () => {
  const last = createState("Nothing yet");
  return (
    <Menu.Root onSelect={({ value }) => last.set(value)}>
      <Menu.ContextTrigger>Right-click here</Menu.ContextTrigger>
      <Menu.Positioner>
        <Menu.Content>
          <Menu.Item value="rename">Rename</Menu.Item>
          <Menu.Item value="delete">Delete</Menu.Item>
        </Menu.Content>
      </Menu.Positioner>
      <output>{last}</output>
    </Menu.Root>
  );
};
```

## Parts to style

### Menu.Trigger
`[data-scope="menu"][data-part="trigger"]`, a `<button>`
- `data-placement` = The placement of the trigger
- `data-side` = The side of the trigger that the trigger is positioned on
- `data-value` = The value of the item
- `data-current` = Present when current
- `data-state` = "open" or "closed"

### Menu.ContextTrigger
`[data-scope="menu"][data-part="context-trigger"]`, a `<div>`
- `data-value` = The value of the item
- `data-current` = Present when current
- `data-state` = "open" or "closed"

### Menu.Indicator
`[data-scope="menu"][data-part="indicator"]`, a `<span>`
- `data-state` = "open" or "closed"

### Menu.Positioner
`[data-scope="menu"][data-part="positioner"]`, a `<div>`
- `--reference-width` : The width of the reference element
- `--reference-height` : The height of the root
- `--available-width` : The available width in viewport
- `--available-height` : The available height in viewport
- `--x` : The x position for transform
- `--y` : The y position for transform
- `--z-index` : The z-index value
- `--transform-origin` : The transform origin for animations

### Menu.Content
`[data-scope="menu"][data-part="content"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-nested` = menu
- `data-has-nested` = menu
- `data-placement` = The placement of the content
- `data-side` = The side of the trigger that the content is positioned on
- `--layer-index` : The index of the dismissable in the layer stack
- `--nested-layer-count` : The number of nested menus

### Menu.Item
`[data-scope="menu"][data-part="item"]`, a `<div>`. Props: `value`, `disabled?`, `closeOnSelect?`, `onSelect?`
- `data-disabled` = Present when disabled
- `data-highlighted` = Present when highlighted
- `data-value` = The value of the item

### Menu.CheckboxItem
`[data-scope="menu"][data-part="checkbox-item"]`, a `<div>`. Props: `value`, `checked`, `disabled?`, `closeOnSelect?`, `onCheckedChange?`
- `data-state` = "checked" or "unchecked"
- `data-highlighted` = Present when highlighted
- `data-disabled` = Present when disabled
- `data-type` = "checkbox"

### Menu.RadioItem
`[data-scope="menu"][data-part="radio-item"]`, a `<div>`. Props: `value`, `checked`, `disabled?`, `closeOnSelect?`, `onCheckedChange?`
- `data-state` = "checked" or "unchecked"
- `data-highlighted` = Present when highlighted
- `data-disabled` = Present when disabled
- `data-type` = "radio"

### Menu.TriggerItem
`[data-scope="menu"][data-part="trigger-item"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-highlighted` = Present when highlighted

### Menu.ItemText
`[data-scope="menu"][data-part="item-text"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-highlighted` = Present when highlighted
- `data-state` = "checked"

### Menu.ItemIndicator
`[data-scope="menu"][data-part="item-indicator"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-highlighted` = Present when highlighted
- `data-state` = "checked"

### Menu.ItemGroup
`[data-scope="menu"][data-part="item-group"]`, a `<div>`

### Menu.ItemGroupLabel
`[data-scope="menu"][data-part="item-group-label"]`, a `<div>`

### Menu.Separator
`[data-scope="menu"][data-part="separator"]`, a `<div>`

### Menu.Arrow
`[data-scope="menu"][data-part="arrow"]`, a `<div>`
- `--arrow-size` : The size of the arrow
- `--arrow-size-half` : Half the size of the arrow
- `--arrow-background` : Use this variable to style the arrow background
- `--arrow-offset` : The offset position of the arrow

### Menu.ArrowTip
`[data-scope="menu"][data-part="arrow-tip"]`, a `<div>`

## Props of Menu.Root

- `open` (`boolean`): The controlled open state of the menu
- `closeOnSelect` (`boolean`, default true): Whether to close the menu when an option is selected
- `loopFocus` (`boolean`, default false): Whether to loop the keyboard navigation.
- `positioning` (`PositioningOptions`): The options used to dynamically position the menu
- `typeahead` (`boolean`, default true): Whether the pressing printable characters should trigger typeahead navigation
- `onOpenChange` (`((details: { open: boolean }) => void)`): Function called when the menu opens or closes
- `onSelect` (`((details: { value: string; modifiers: ModifierKeys }) => void)`): Function called when a menu item is selected.
- `onHighlightChange` (`((details: { highlightedValue: string | null }) => void)`): Function called when the highlighted menu item changes.

## Keyboard, built in

- Space: Activates/Selects the highlighted item
- Enter: Activates/Selects the highlighted item
- ArrowDown: Highlights the next item in the menu
- ArrowUp: Highlights the previous item in the menu
- ArrowRight, ArrowLeft: When focus is on trigger, opens or closes the submenu depending on reading direction.
- Esc: Closes the menu and moves focus to the trigger
