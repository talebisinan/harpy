# RatingGroup

A rating in stars. The first Item has index 1.

Page code: `@harpy/ui/page/rating-group`

## Example

```tsx
import { RatingGroup } from "@harpy/ui";

export default () => (
  <RatingGroup.Root value={3} count={5}>
    <RatingGroup.Label>Rating</RatingGroup.Label>
    <RatingGroup.Control>
      {[1, 2, 3, 4, 5].map(index => <RatingGroup.Item index={index}>★</RatingGroup.Item>)}
    </RatingGroup.Control>
  </RatingGroup.Root>
);
```

## Parts to style

### RatingGroup.Root
`[data-scope="rating-group"][data-part="root"]`, a `<div>`

### RatingGroup.Label
`[data-scope="rating-group"][data-part="label"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-required` = Present when required

### RatingGroup.Control
`[data-scope="rating-group"][data-part="control"]`, a `<div>`
- `data-readonly` = Present when read-only
- `data-disabled` = Present when disabled

### RatingGroup.Item
`[data-scope="rating-group"][data-part="item"]`, a `<span>`. Props: `index`
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-checked` = Present when checked
- `data-highlighted` = Present when highlighted
- `data-half`

## Props of RatingGroup.Root

- `value` (`number`): The controlled value of the rating
- `disabled` (`boolean`): Whether the rating is disabled.
- `invalid` (`boolean`, default false): Whether what was entered is wrong.
- `readOnly` (`boolean`): Whether the rating is readonly.
- `required` (`boolean`): Whether the rating is required.
- `name` (`string`): The name attribute of the rating element (used in forms).
- `form` (`string`): The associate form of the underlying input element.
- `count` (`number`, default 5): The total number of ratings.
- `allowHalf` (`boolean`): Whether to allow half stars.
- `onValueChange` (`((details: { value: number }) => void)`): Function to be called when the rating value changes.
- `onHoverChange` (`((details: { hoveredValue: number }) => void)`): Function to be called when the rating value is hovered.

## Keyboard, built in

- ArrowRight: Moves focus to the next star, increasing the rating value based on the `allowHalf` property.
- ArrowLeft: Moves focus to the previous star, decreasing the rating value based on the `allowHalf` property.
- Enter: Selects the focused star in the rating group.
