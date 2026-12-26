# Toggle

A button that stays pressed.

Page code: `@harpy/ui/page/toggle`

## Example

```tsx
import { Toggle } from "@harpy/ui";

export default () => <Toggle.Root aria-label="Bold">B</Toggle.Root>;
```

## Parts to style

### Toggle.Root
`[data-scope="toggle"][data-part="root"]`, a `<button>`
- `data-state` = "on" or "off"
- `data-pressed` = Present when pressed
- `data-disabled` = Present when disabled

### Toggle.Indicator
`[data-scope="toggle"][data-part="indicator"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-pressed` = Present when pressed
- `data-state` = "on" or "off"

## Props of Toggle.Root

- `pressed` (`boolean`): The pressed state of the toggle.
- `disabled` (`boolean`): Whether the toggle is disabled.
- `onPressedChange` (`(details: { pressed: boolean }) => void`): Called when it is pressed or released.

## Keyboard, built in

- Space, Enter: Toggle the pressed state
