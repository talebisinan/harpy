# Layout

The frame of an app: a sidebar, the content and maybe details beside it. On a narrow screen they follow each other. A page with details of its own puts a second one without a sidebar into `Layout.Main`.

A plain element. It needs no page code, and its look comes from `@harpy/ui/style.css`.

## Example

```tsx
import { Button, Layout, Nav, Text } from "@harpy/ui";

export default () => (
  <Layout.Root>
    <Layout.Sidebar>
      <Nav.Root aria-label="Example">
        <Nav.Item href="#layout" aria-current="page">Trips</Nav.Item>
        <Nav.Item href="#layout">People</Nav.Item>
      </Nav.Root>
    </Layout.Sidebar>
    <Layout.Main as="div">
      <h2>Trips</h2>
      <Text tone="muted">Nothing planned yet.</Text>
      <Button variant="primary" style="align-self: start">Plan a trip</Button>
    </Layout.Main>
  </Layout.Root>
);
```

```tsx
import { createState } from "@harpy/harpy";
import { Card, Layout, Stack, Text } from "@harpy/ui";

const PEOPLE = [
  { id: "ada", name: "Ada", what: "Plays the piano" },
  { id: "grace", name: "Grace", what: "Plays the drums" },
];

/** A page with details of its own, for the `Layout.Main` of an app. On a narrow screen they cover it once somebody is picked. */
export default () => {
  const picked = createState<string | null>(null);
  const person = () => PEOPLE.find(({ id }) => id === picked()) ?? PEOPLE[0]!;
  return (
    <Layout.Root>
      <Layout.Main as="div">
        <Stack>
          {PEOPLE.map(({ id, name }) => (
            <Card as="button" type="button" aria-pressed={() => person().id === id} onClick={() => picked.set(id)}>{name}</Card>
          ))}
        </Stack>
      </Layout.Main>
      <Layout.Aside aria-label="Details" state={() => (picked() === null ? "closed" : "open")}>
        <Layout.Back as="button" type="button" icon="arrow-left" onClick={() => picked.set(null)}>All people</Layout.Back>
        <Card variant="panel">
          <h3>{() => person().name}</h3>
          <Text tone="muted">{() => person().what}</Text>
        </Card>
      </Layout.Aside>
    </Layout.Root>
  );
};
```

## Parts

### Layout.Root
`[data-ui="layout"]`, a `<div>`. The frame of an app: a sidebar, the content and maybe details beside it. On a narrow screen they follow each other. A page with details of its own puts a second one without a sidebar into `Layout.Main`.

### Layout.Sidebar
`[data-ui="layout-sidebar"]`, a `<div>`. Stays while the content scrolls.

### Layout.Main
`[data-ui="layout-main"]`, a `<main>`. The content. Give the one in a page `as="div"`, because a document has one `<main>`.

### Layout.Aside
`[data-ui="layout-aside"]`, a `<aside>`. Details about what is chosen in the content. It stays while the content scrolls. With a `state`, it does not follow the content on a narrow screen: `open` covers everything, `closed` is not there. On a wide screen it is always there.
- `state`: `open`, `closed`. In CSS: `data-state`

### Layout.Back
`[data-ui="layout-back"]`, a `<a>`. Leads back from details that cover the content. It only shows while they do. Give it the `href` of the page without them, or `as="button"`.
- `icon`: `alert`, `arrow-left`, `arrow-right`, `bell`, `calendar`, `check`, `chevron-down`, `chevron-left`, `chevron-right`, `chevron-up`, `close`, `copy`, `dot`, `download`, `edit`, `external`, `eye`, `eye-off`, `file`, `filter`, `folder`, `half`, `home`, `info`, `link`, `menu`, `minus`, `more`, `pause`, `play`, `plus`, `redo`, `ring`, `search`, `send`, `settings`, `star`, `star-filled`, `trash`, `undo`, `upload`, `user`, `users`, or one of your own. In CSS: `data-icon`
