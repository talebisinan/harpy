# Nav

Links to the parts of an app. Give it an `aria-label`.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Badge, Nav } from "@harpy/ui";

export default () => (
  <Nav.Root aria-label="Mail">
    <Nav.Item href="#nav" icon="bell" aria-current="page">Inbox <Badge tone="accent">3</Badge></Nav.Item>
    <Nav.Item href="#nav" icon="send">Sent</Nav.Item>
    <Nav.Heading>Folders</Nav.Heading>
    <Nav.Item href="#nav" icon="folder">Invoices</Nav.Item>
    <Nav.Item href="#nav" icon="folder">Trips</Nav.Item>
  </Nav.Root>
);
```

## Parts

### Nav.Root
`[data-ui="nav"]`, a `<nav>`. Links to the parts of an app. Give it an `aria-label`.

### Nav.Heading
`[data-ui="nav-heading"]`, a `<h3>`. Names the links below it.

### Nav.Item
`[data-ui="nav-item"]`, a `<a>`. A link, or with `as="button"` a button. `aria-current="page"` marks the open one.
- `icon`: `alert`, `arrow-left`, `arrow-right`, `bell`, `calendar`, `check`, `chevron-down`, `chevron-left`, `chevron-right`, `chevron-up`, `close`, `copy`, `dot`, `download`, `edit`, `external`, `eye`, `eye-off`, `file`, `filter`, `folder`, `half`, `home`, `info`, `link`, `menu`, `minus`, `more`, `pause`, `play`, `plus`, `redo`, `ring`, `search`, `send`, `settings`, `star`, `star-filled`, `trash`, `undo`, `upload`, `user`, `users`, or one of your own. In CSS: `data-icon`
