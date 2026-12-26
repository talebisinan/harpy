# Toast

A short message that goes away by itself. Keep a list in state, render it in Toast.Region and remove an entry when it closes.

Page code: `@harpy/ui/page/toast`

## Example

```tsx
import { createState, For } from "@harpy/harpy";
import { Toast } from "@harpy/ui";

interface Message {
  id: number;
  text: string;
}

export default () => {
  const messages = createState<readonly Message[]>([]);
  let nextId = 1;
  const show = (text: string) => messages.update(all => [...all, { id: nextId++, text }]);
  const remove = (id: number) => messages.update(all => all.filter(message => message.id !== id));
  return (
    <>
      <button type="button" onClick={() => show("Your changes are saved.")}>Save</button>
      <Toast.Region>
        <For each={messages} key={message => message.id}>
          {message => (
            <Toast.Root duration={4000} onOpenChange={() => remove(message().id)}>
              <Toast.Title>Saved</Toast.Title>
              <Toast.Description>{() => message().text}</Toast.Description>
              <Toast.CloseTrigger aria-label="Close" />
            </Toast.Root>
          )}
        </For>
      </Toast.Region>
    </>
  );
};
```

## With the default style

- `data-tone` : the color of a meaning, such as `danger`

## Parts to style

### Toast.Root
`[data-scope="toast"][data-part="root"]`, a `<div>`
- `data-state` = "open" or "closed"
- `data-type` = Whatever the type prop is
- `data-placement` = The placement of the toast
- `data-align`
- `data-side` = The side of the trigger that the toast is positioned on
- `data-mounted` = Present when mounted
- `data-paused` = Present when paused
- `data-first`
- `data-sibling`
- `data-stack`
- `data-overlap` = Present when overlapping

### Toast.Title
`[data-scope="toast"][data-part="title"]`, a `<div>`

### Toast.Description
`[data-scope="toast"][data-part="description"]`, a `<div>`

### Toast.ActionTrigger
`[data-scope="toast"][data-part="action-trigger"]`, a `<button>`

### Toast.CloseTrigger
`[data-scope="toast"][data-part="close-trigger"]`, a `<button>`

## Props of Toast.Root

- `open` (`boolean`, default true): Whether the toast is visible. Set it to false to close the toast early.
- `type` (`string`): Any name, for styling. "error" also interrupts screen readers.
- `duration` (`number`, default 5000): Milliseconds until it closes. Waits while the pointer or the focus is on it. 0 keeps it open.
- `onOpenChange` (`(details: { open: boolean }) => void`): Called when the toast has left the screen, after its animation. Remove it from your list here.
