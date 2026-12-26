# Tabs

Views of which one is shown at a time.

Page code: `@harpy/ui/page/tabs`

## Example

```tsx
import { Tabs } from "@harpy/ui";

export default () => (
  <Tabs.Root value="account">
    <Tabs.List>
      <Tabs.Trigger value="account">Account</Tabs.Trigger>
      <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
      <Tabs.Trigger value="team" disabled>Team</Tabs.Trigger>
      <Tabs.Indicator />
    </Tabs.List>
    <Tabs.Content value="account">Your account</Tabs.Content>
    <Tabs.Content value="billing">Your bills</Tabs.Content>
    <Tabs.Content value="team">Your team</Tabs.Content>
  </Tabs.Root>
);
```

## Parts to style

### Tabs.Root
`[data-scope="tabs"][data-part="root"]`, a `<div>`
- `data-orientation` = The orientation of the tabs
- `data-focus` = Present when focused

### Tabs.List
`[data-scope="tabs"][data-part="list"]`, a `<div>`
- `data-focus` = Present when focused
- `data-orientation` = The orientation of the list

### Tabs.Trigger
`[data-scope="tabs"][data-part="trigger"]`, a `<button>`. Props: `value`, `disabled?`
- `data-orientation` = The orientation of the trigger
- `data-disabled` = Present when disabled
- `data-value` = The value of the item
- `data-selected` = Present when selected
- `data-focus` = Present when focused

### Tabs.Indicator
`[data-scope="tabs"][data-part="indicator"]`, a `<div>`
- `data-orientation` = The orientation of the indicator
- `--transition-property` : The transition property value for the Indicator
- `--left` : The left position value
- `--top` : The top position value
- `--width` : The width of the element
- `--height` : The height of the element

### Tabs.Content
`[data-scope="tabs"][data-part="content"]`, a `<div>`. Props: `value`
- `data-selected` = Present when selected
- `data-orientation` = The orientation of the content

## Props of Tabs.Root

- `value` (`string | null`): The controlled selected tab value
- `orientation` (`"horizontal" | "vertical"`, default "horizontal"): The orientation of the tabs. Can be `horizontal` or `vertical` - `horizontal`: only left and right arrow key navigation will work. - `vertical`: only up and down arrow key navigation will work.
- `activationMode` (`"manual" | "automatic"`, default "automatic"): The activation mode of the tabs. Can be `manual` or `automatic` - `manual`: Tabs are activated when clicked or press `enter` key. - `automatic`: Tabs are activated when receiving focus
- `loopFocus` (`boolean`, default true): Whether the keyboard navigation will loop from last tab to first, and vice versa.
- `deselectable` (`boolean`): Whether the active tab can be deselected when clicking on it.
- `onValueChange` (`((details: { value: string }) => void)`): Callback to be called when the selected/active tab changes

## Keyboard, built in

- Tab: When focus moves onto the tabs, focuses the active trigger. When a trigger is focused, moves focus to the active content.
- ArrowDown: Moves focus to the next trigger in vertical orientation and activates its associated content.
- ArrowRight: Moves focus to the next trigger in horizontal orientation and activates its associated content.
- ArrowUp: Moves focus to the previous trigger in vertical orientation and activates its associated content.
- ArrowLeft: Moves focus to the previous trigger in horizontal orientation and activates its associated content.
- Home: Moves focus to the first trigger and activates its associated content.
- End: Moves focus to the last trigger and activates its associated content.
- Enter, Space: In manual mode, when a trigger is focused, moves focus to its associated content.
