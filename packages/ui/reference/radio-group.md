# RadioGroup

One choice out of a few that are all visible.

Page code: `@harpy/ui/page/radio-group`

## Example

```tsx
import { RadioGroup } from "@harpy/ui";

export default () => (
  <RadioGroup.Root value="monthly" name="plan">
    <RadioGroup.Label>Plan</RadioGroup.Label>
    <RadioGroup.Item value="monthly">
      <RadioGroup.ItemControl /> <RadioGroup.ItemText>Monthly</RadioGroup.ItemText>
    </RadioGroup.Item>
    <RadioGroup.Item value="yearly">
      <RadioGroup.ItemControl /> <RadioGroup.ItemText>Yearly</RadioGroup.ItemText>
    </RadioGroup.Item>
  </RadioGroup.Root>
);
```

```tsx
import { RadioGroup, Text } from "@harpy/ui";

/** Choices on cards, with room for a description. */
export default () => (
  <RadioGroup.Root value="express" data-variant="cards">
    <RadioGroup.Label>Delivery</RadioGroup.Label>
    <RadioGroup.Item value="standard">
      <RadioGroup.ItemControl /> <RadioGroup.ItemText>Standard</RadioGroup.ItemText>
    </RadioGroup.Item>
    <RadioGroup.Item value="express">
      <RadioGroup.ItemControl />
      <RadioGroup.ItemText>Express <Text size="small" tone="muted">Arrives tomorrow.</Text></RadioGroup.ItemText>
    </RadioGroup.Item>
  </RadioGroup.Root>
);
```

## With the default style

- `data-variant="cards"` : each choice on a card, with room for a description

## Parts to style

### RadioGroup.Root
`[data-scope="radio-group"][data-part="root"]`, a `<div>`
- `data-orientation` = The orientation of the radio-group
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-required` = Present when required

### RadioGroup.Label
`[data-scope="radio-group"][data-part="label"]`, a `<span>`
- `data-orientation` = The orientation of the label
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-required` = Present when required

### RadioGroup.Item
`[data-scope="radio-group"][data-part="item"]`, a `<label>`. Props: `value`, `disabled?`, `invalid?`
- `data-state` = "checked" or "unchecked"
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-focus` = Present when focused
- `data-focus-visible` = Present when focused with the keyboard
- `data-hover` = Present when hovered
- `data-orientation` = "horizontal" or "vertical"

### RadioGroup.ItemControl
`[data-scope="radio-group"][data-part="item-control"]`, a `<span>`
- `data-active` = Present when active or pressed
- `data-state` = "checked" or "unchecked"
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-focus` = Present when focused
- `data-focus-visible` = Present when focused with the keyboard
- `data-hover` = Present when hovered
- `data-orientation` = "horizontal" or "vertical"

### RadioGroup.ItemText
`[data-scope="radio-group"][data-part="item-text"]`, a `<span>`
- `data-state` = "checked" or "unchecked"
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-focus` = Present when focused
- `data-focus-visible` = Present when focused with the keyboard
- `data-hover` = Present when hovered
- `data-orientation` = "horizontal" or "vertical"

### RadioGroup.Indicator
`[data-scope="radio-group"][data-part="indicator"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-orientation` = The orientation of the indicator
- `--transition-property` : The transition property value for the Indicator
- `--left` : The left position value
- `--top` : The top position value
- `--width` : The width of the element
- `--height` : The height of the element

## Props of RadioGroup.Root

- `value` (`string | null`): The controlled value of the radio group
- `disabled` (`boolean`): If `true`, the radio group will be disabled
- `invalid` (`boolean`): If `true`, the radio group is marked as invalid.
- `readOnly` (`boolean`): Whether the radio group is read-only
- `required` (`boolean`): If `true`, the radio group is marked as required.
- `name` (`string`): The name of the input fields in the radio (Useful for form submission).
- `form` (`string`): The associate form of the underlying input.
- `orientation` (`"horizontal" | "vertical"`): Orientation of the radio group
- `onValueChange` (`((details: { value: string | null }) => void)`): Function called once a radio is checked

## Keyboard, built in

- Tab: Moves focus to either the checked radio item or the first radio item in the group.
- Space: When focus is on an unchecked radio item, checks it.
- ArrowDown: Moves focus and checks the next radio item in the group.
- ArrowRight: Moves focus and checks the next radio item in the group.
- ArrowUp: Moves focus to the previous radio item in the group.
- ArrowLeft: Moves focus to the previous radio item in the group.
