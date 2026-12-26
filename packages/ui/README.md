# @harpy/ui

Forty components for Harpy, made of parts and without any style, and an optional default style for them. [llms.txt](llms.txt) is the guide, for people and agents alike. `reference/` has a page per component, with its parts, the attributes to style and an example.

```tsx
import { Tabs } from "@harpy/ui";

<Tabs.Root value={tab} onValueChange={({ value }) => tab.set(value)}>
  <Tabs.List class="tabs">
    <Tabs.Trigger value="account">Account</Tabs.Trigger>
    <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
  </Tabs.List>
  <Tabs.Content value="account">…</Tabs.Content>
  <Tabs.Content value="billing">…</Tabs.Content>
</Tabs.Root>
```

```css
[data-scope="tabs"][data-part="trigger"][data-selected] { border-bottom: 2px solid; }
```

## The default style

```ts
import "@harpy/ui/style.css";
```

That is all it takes. The style is in a `@layer`, so any rule of an app wins, and most themes only set a few variables such as `--ui-accent` and `--ui-radius`. It also brings plain elements: `Button`, `Badge`, `Card`, `Callout`, `Icon`, `Text`, `List`, `Timeline`, `Meter`, `Nav`, `Layout`, `Stack`, `Row`, `Grid` and more.

`bun run showcase` writes `showcase/index.html`, a page with every component, its code, and what a theme can change. `bun run showcase my-theme.css` shows the same in your theme.

## How it works

A feature only describes parts, so it can run in the background or on a server. Each `Root` becomes a custom element such as `<harpy-tabs>` in the page. It finds the parts inside it and runs them with a [Zag.js](https://zagjs.com) state machine: focus, keyboard, accessibility and position. So a menu opens at once even if its feature is far away, and the feature hears about the result.

| File | What it does |
| --- | --- |
| `src/definitions.ts` | All components as plain data: parts, state, options |
| `src/component.ts` | Turns a definition into JSX components |
| `src/page/host.ts` | The custom element that brings the parts to life |
| `src/page/components/` | One file per component, with whatever is special about it |
| `src/elements.ts` | The plain elements as data: tags and looks |
| `src/style/` | The default style. `theme.css` has all variables |
| `scripts/icons.ts` | Writes `src/style/icons.css` |
| `scripts/describe.ts` | Writes `llms.txt` and `reference/`. Run `bun run describe` after a change |

To add a component of Zag.js, add a definition, a file in `src/page/components/` and an example.

## Limits

- Handlers cannot stop an event, and options that are functions do not exist, because both would have to answer before the page goes on.
- If the feature refuses a change by not updating its state, the page keeps showing what the person chose, like a native input does.
- Do not bind a live `style` to a part that is positioned. Use a class.
- Parts that fill themselves, such as the days of a calendar, can be styled but not replaced.
- Files stay on the page. A feature in the browser can `fetch` them, one on a server needs a form.
