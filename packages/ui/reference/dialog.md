# Dialog

A window over the page. AlertDialog is the same with a role that asks for an answer.

Page code: `@harpy/ui/page/dialog`

## Example

```tsx
import { createState } from "@harpy/harpy";
import { Dialog } from "@harpy/ui";

export default () => {
  const open = createState(false);
  return (
    <>
      <Dialog.Root open={open} onOpenChange={details => open.set(details.open)}>
        <Dialog.Trigger>Edit profile</Dialog.Trigger>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Title>Edit profile</Dialog.Title>
            <Dialog.Description>Others can see your name.</Dialog.Description>
            <label>Name <input value="Ada" /></label>
            <button type="button" onClick={() => open.set(false)}>Save</button>
            <Dialog.CloseTrigger aria-label="Close" />
          </Dialog.Content>
        </Dialog.Positioner>
      </Dialog.Root>
      <output>{() => (open() ? "Open" : "Closed")}</output>
    </>
  );
};
```

```tsx
import { createState } from "@harpy/harpy";
import { AlertDialog, Row } from "@harpy/ui";

export default () => {
  const isDeleted = createState(false);
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger>Delete project</AlertDialog.Trigger>
      <AlertDialog.Backdrop />
      <AlertDialog.Positioner>
        <AlertDialog.Content>
          <AlertDialog.Title>Delete this project?</AlertDialog.Title>
          <AlertDialog.Description>You cannot undo this.</AlertDialog.Description>
          <Row justify="end">
            <AlertDialog.CloseTrigger>Cancel</AlertDialog.CloseTrigger>
            <AlertDialog.CloseTrigger data-variant="primary" data-tone="danger" onClick={() => isDeleted.set(true)}>Delete</AlertDialog.CloseTrigger>
          </Row>
        </AlertDialog.Content>
      </AlertDialog.Positioner>
      <output>{() => (isDeleted() ? "Deleted" : "Still there")}</output>
    </AlertDialog.Root>
  );
};
```

```tsx
import type { Child } from "@harpy/harpy";
import { Dialog, Menu, Tooltip } from "@harpy/ui";

/** Your own component can be any part, as long as it passes its props on to one element. */
const DangerButton = ({ children, ...props }: { children?: Child }) => (
  <button {...props} class="danger">{children}</button>
);

/** One button that opens a dialog, has a tooltip and is your own component. */
export default () => (
  <Dialog.Root>
    <Tooltip.Root openDelay={0}>
      <Tooltip.Trigger as={Dialog.Trigger}>Settings</Tooltip.Trigger>
      <Tooltip.Positioner><Tooltip.Content>Opens the settings</Tooltip.Content></Tooltip.Positioner>
    </Tooltip.Root>
    <Dialog.Backdrop />
    <Dialog.Positioner>
      <Dialog.Content>
        <Dialog.Title>Settings</Dialog.Title>
        <Menu.Root>
          <Menu.Trigger as={DangerButton}>Reset</Menu.Trigger>
          <Menu.Positioner>
            <Menu.Content><Menu.Item value="all">Reset everything</Menu.Item></Menu.Content>
          </Menu.Positioner>
        </Menu.Root>
        <Dialog.CloseTrigger>Done</Dialog.CloseTrigger>
      </Dialog.Content>
    </Dialog.Positioner>
  </Dialog.Root>
);
```

## With the default style

- `data-size="large"` : on Content, a wider window

## Parts to style

### Dialog.Trigger
`[data-scope="dialog"][data-part="trigger"]`, a `<button>`
- `data-value` = The value of the item
- `data-state` = "open" or "closed"
- `data-current` = Present when current

### Dialog.Backdrop
`[data-scope="dialog"][data-part="backdrop"]`, a `<div>`
- `data-state` = "open" or "closed"
- `--layer-index` : The index of the dismissable in the layer stack

### Dialog.Positioner
`[data-scope="dialog"][data-part="positioner"]`, a `<div>`

### Dialog.Content
`[data-scope="dialog"][data-part="content"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-nested` = dialog
- `data-has-nested` = dialog
- `--layer-index` : The index of the dismissable in the layer stack
- `--nested-layer-count` : The number of nested dialogs

### Dialog.Title
`[data-scope="dialog"][data-part="title"]`, a `<h2>`

### Dialog.Description
`[data-scope="dialog"][data-part="description"]`, a `<div>`

### Dialog.CloseTrigger
`[data-scope="dialog"][data-part="close-trigger"]`, a `<button>`

## Props of Dialog.Root

- `open` (`boolean`): The controlled open state of the dialog
- `modal` (`boolean`, default true): Whether to prevent pointer interaction outside the element and hide all content below it
- `closeOnEscape` (`boolean`, default true): Whether to close the dialog when the escape key is pressed
- `closeOnInteractOutside` (`boolean`, default `true` for modal dialogs, `false` for non-modal dialogs): Whether to close the dialog when the outside is clicked
- `preventScroll` (`boolean`, default true): Whether to prevent scrolling behind the dialog when it's opened
- `trapFocus` (`boolean`, default true): Whether to trap focus inside the dialog when it's opened
- `restoreFocus` (`boolean`): Whether to restore focus to the element that had focus before the dialog was opened
- `onOpenChange` (`((details: { open: boolean }) => void)`): Function to call when the dialog's open state changes

## Keyboard, built in

- Enter: When focus is on the trigger, opens the dialog.
- Tab: Moves focus to the next focusable element within the content. Focus is trapped within the dialog.
- Shift + Tab: Moves focus to the previous focusable element. Focus is trapped within the dialog.
- Esc: Closes the dialog and moves focus to trigger or the defined final focus element
