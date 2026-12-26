# ToggleGroup

Buttons of which one or several stay pressed.

Page code: `@harpy/ui/page/toggle-group`

## Example

```tsx
import { ToggleGroup } from "@harpy/ui";

export default () => (
  <ToggleGroup.Root value={["left"]} aria-label="Alignment">
    <ToggleGroup.Item value="left">Left</ToggleGroup.Item>
    <ToggleGroup.Item value="center">Center</ToggleGroup.Item>
    <ToggleGroup.Item value="right">Right</ToggleGroup.Item>
  </ToggleGroup.Root>
);
```

```tsx
import { Badge, ToggleGroup } from "@harpy/ui";

/** Filters: apart from each other, with a number. */
export default () => (
  <ToggleGroup.Root value={["all"]} data-variant="chips" aria-label="Show">
    <ToggleGroup.Item value="all">Everything <b>28</b></ToggleGroup.Item>
    <ToggleGroup.Item value="sale"><Badge variant="plain" tone="accent">On sale</Badge> <b>4</b></ToggleGroup.Item>
    <ToggleGroup.Item value="gone"><Badge variant="plain" tone="danger" icon="close">Sold out</Badge> <b>1</b></ToggleGroup.Item>
  </ToggleGroup.Root>
);
```

```tsx
import { ToggleGroup } from "@harpy/ui";

/** With a tone, what is chosen is filled, which is easier to see where several can be chosen. */
export default () => (
  <ToggleGroup.Root multiple value={["cheese", "olives"]} data-variant="chips" data-tone="accent" aria-label="Toppings">
    <ToggleGroup.Item value="cheese">Cheese</ToggleGroup.Item>
    <ToggleGroup.Item value="olives">Olives</ToggleGroup.Item>
    <ToggleGroup.Item value="basil">Basil</ToggleGroup.Item>
  </ToggleGroup.Root>
);
```

## With the default style

- `data-variant="chips"` : apart from each other, for filters
- `data-tone` : what is chosen is filled with the color of a meaning, such as `accent` where several can be chosen

## Parts to style

### ToggleGroup.Root
`[data-scope="toggle-group"][data-part="root"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the toggle-group
- `data-focus` = Present when focused

### ToggleGroup.Item
`[data-scope="toggle-group"][data-part="item"]`, a `<button>`. Props: `value`, `disabled?`
- `data-focus` = Present when focused
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the item
- `data-state` = "on" or "off"

## Props of ToggleGroup.Root

- `value` (`string[]`): The controlled selected value of the toggle group.
- `multiple` (`boolean`): Whether to allow multiple toggles to be selected.
- `orientation` (`Orientation`, default "horizontal"): The orientation of the toggle group.
- `loopFocus` (`boolean`, default true): Whether to loop focus inside the toggle group.
- `disabled` (`boolean`): Whether the toggle is disabled.
- `deselectable` (`boolean`, default true): Whether the toggle group allows empty selection. **Note:** This is ignored if `multiple` is `true`.
- `onValueChange` (`((details: { value: string[] }) => void)`): Function to call when the toggle is clicked.

## Keyboard, built in

- Tab: Moves focus to either the pressed item or the first item in the group.
- Space: Activates/deactivates the item.
- Enter: Activates/deactivates the item.
- ArrowDown: Moves focus to the next item in the group.
- ArrowRight: Moves focus to the next item in the group.
- ArrowUp: Moves focus to the previous item in the group.
- ArrowLeft: Moves focus to the previous item in the group.
- Home: Moves focus to the first item.
- End: Moves focus to the last item.
