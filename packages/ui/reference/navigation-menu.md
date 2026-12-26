# NavigationMenu

Links of a site, some behind buttons that open a panel. Put all Content into one Viewport to share a panel that changes its size.

Page code: `@harpy/ui/page/navigation-menu`

## Example

```tsx
import { NavigationMenu } from "@harpy/ui";

export default () => (
  <NavigationMenu.Root>
    <NavigationMenu.List>
      <NavigationMenu.Item value="products">
        <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
        <NavigationMenu.Content>
          <NavigationMenu.Link href="#boats">Boats</NavigationMenu.Link>
          <NavigationMenu.Link href="#sails">Sails</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
      <NavigationMenu.Item value="company">
        <NavigationMenu.Trigger>Company</NavigationMenu.Trigger>
        <NavigationMenu.Content>
          <NavigationMenu.Link href="#team">Team</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
      <NavigationMenu.Item value="prices">
        <NavigationMenu.Link href="#prices" current>Prices</NavigationMenu.Link>
      </NavigationMenu.Item>
    </NavigationMenu.List>
  </NavigationMenu.Root>
);
```

## Parts to style

### NavigationMenu.Root
`[data-scope="navigation-menu"][data-part="root"]`, a `<nav>`
- `data-orientation` = The orientation of the navigation-menu
- `--trigger-width` : The width of the Root
- `--trigger-height` : The height of the Root
- `--trigger-x` : The trigger x value for the Root
- `--trigger-y` : The trigger y value for the Root
- `--viewport-width` : The width of the Root
- `--viewport-height` : The height of the Root
- `--viewport-x` : The viewport x value for the Root
- `--viewport-y` : The viewport y value for the Root

### NavigationMenu.List
`[data-scope="navigation-menu"][data-part="list"]`, a `<ul>`
- `data-orientation` = The orientation of the list

### NavigationMenu.Item
`[data-scope="navigation-menu"][data-part="item"]`, a `<li>`. Props: `value`, `disabled?`
- `data-value` = The value of the item
- `data-state` = "open" or "closed"
- `data-orientation` = The orientation of the item
- `data-disabled` = Present when disabled

### NavigationMenu.Trigger
`[data-scope="navigation-menu"][data-part="trigger"]`, a `<button>`
- `data-trigger-proxy-id`
- `data-value` = The value of the item
- `data-state` = "open" or "closed"
- `data-disabled` = Present when disabled

### NavigationMenu.ItemIndicator
`[data-scope="navigation-menu"][data-part="item-indicator"]`, a `<span>`
- `data-state` = "open" or "closed"
- `data-orientation` = The orientation of the item
- `data-value` = The value of the item

### NavigationMenu.Link
`[data-scope="navigation-menu"][data-part="link"]`, a `<a>`. Props: `value?`, `current?`
- `data-value` = The value of the item
- `data-current` = Present when current

### NavigationMenu.Content
`[data-scope="navigation-menu"][data-part="content"]`, a `<div>`. Props: `value?`
- `data-state` = "open" or "closed"
- `data-orientation` = The orientation of the content
- `data-value` = The value of the item
- `--layer-index` : The index of the dismissable in the layer stack
- `--nested-layer-count` : The number of nested navigation-menus

### NavigationMenu.Indicator
`[data-scope="navigation-menu"][data-part="indicator"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-orientation` = The orientation of the indicator

### NavigationMenu.Arrow
`[data-scope="navigation-menu"][data-part="arrow"]`, a `<div>`
- `data-orientation` = The orientation of the arrow

### NavigationMenu.ViewportPositioner
`[data-scope="navigation-menu"][data-part="viewport-positioner"]`, a `<div>`
- `data-orientation` = The orientation of the viewportpositioner
- `data-align`

### NavigationMenu.Viewport
`[data-scope="navigation-menu"][data-part="viewport"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-orientation` = The orientation of the viewport
- `data-align`
- `--viewport-width` : The width of the Viewport
- `--viewport-height` : The height of the Viewport
- `--viewport-x` : The viewport x value for the Viewport
- `--viewport-y` : The viewport y value for the Viewport

## Props of NavigationMenu.Root

- `value` (`string`): The controlled value of the navigation menu
- `openDelay` (`number`, default 200): The delay before the menu opens
- `closeDelay` (`number`, default 300): The delay before the menu closes
- `orientation` (`"horizontal" | "vertical"`, default "horizontal"): The orientation of the element.
- `disableClickTrigger` (`boolean`): Whether to disable the click trigger
- `disableHoverTrigger` (`boolean`): Whether to disable the hover trigger
- `disablePointerLeaveClose` (`boolean`): Whether to disable the pointer leave close
- `onValueChange` (`((details: { value: string }) => void)`): Function called when the value of the menu changes

## Keyboard, built in

- ArrowDown: When focus is on trigger (vertical orientation), moves focus to the next trigger.
- ArrowUp: When focus is on trigger (vertical orientation), moves focus to the previous trigger.
- ArrowRight: When focus is on trigger (horizontal orientation), moves focus to the next trigger.When focus is on content, moves focus to the next link.
- ArrowLeft: When focus is on trigger (horizontal orientation), moves focus to the previous trigger.When focus is on content, moves focus to the previous link.
- Home: When focus is on trigger, moves focus to the first trigger.When focus is on content, moves focus to the first link.
- End: When focus is on trigger, moves focus to the last trigger.When focus is on content, moves focus to the last link.
