# @harpy/ui

Accessible components for Harpy. Focus, keyboard and screen reader support are built in. They come without any style. Add the default style, change it, or write your own.

## The default style

```ts
import "@harpy/ui/style.css"; // once, in main.ts or in any file of the app
```

`serveApp` loads the stylesheets that an app imports, before the page shows. With another bundler, link the file yourself.

- Any CSS rule of yours wins over it, whatever its selector, because all of it is in a `@layer`.
- To change the look, set variables: `:root { --ui-accent: #0f766e; --ui-on-accent: #fff; --ui-radius: 4px; }`. `src/style/theme.css` has all of them. Never repeat its colors as numbers. Use `var(--ui-text-muted)` and so on.
- Light or dark follows the system. `color-scheme: dark` on any element decides for everything in it. A color of yours for both is `light-dark(#0f766e, #5eead4)`.
- `tone` says what something means: `accent`, `success`, `warning`, `danger`. Add one with four variables: `[data-tone="sale"] { --tone: …; --on-tone: …; --tone-soft: …; --tone-text: …; }`.
- Build pages from the plain elements below (`Layout`, `Nav`, `Card`, `Stack`, `Row`, `Button`, `Badge`) before you write CSS. Plain `<h1>`, `<a>`, `<input>`, `<textarea>`, `<select>` and `<table>` have the style too.
- Triggers look like buttons. Give them the looks of `Button` as attributes: `<Dialog.Trigger data-variant="primary" data-icon="plus">`.
- Leave indicators and closing buttons empty, and they show an icon: `<Select.Indicator />`, `<Dialog.CloseTrigger aria-label="Close" />`.
- An icon of your own: `[data-icon="boat"] { --ui-icon: url("data:image/svg+xml,…"); }`, then `<Icon icon="boat" />` or `<Button icon="boat">`.
- See everything on one page with `bun run showcase`, and with your theme on top with `bun run showcase my-theme.css`.

## Rules

1. Import parts from `@harpy/ui`. `serveApp` adds the page code for the components you use. Only if you bundle the page yourself, import it in the script that mounts the features: `import "@harpy/ui/page"`, or only what is used, such as `import "@harpy/ui/page/dialog"`.
2. Every component is a `Root` with parts inside. Leave out parts you do not need and put your own elements between them.
3. Give any part a `class`, or select it by `[data-scope="tabs"][data-part="trigger"]`. Never select by `id`.
4. Style states with the attributes listed for each part, such as `[data-state="open"]`, `[data-highlighted]` or `[data-disabled]`. Do not keep state of your own just for styling.
5. `as` turns a part into another element or into your own component: `<Dialog.Trigger as={Button}>`. The component must pass its props on to one element. To make one element two parts, nest them: `<Tooltip.Trigger as={Dialog.Trigger}>`.
6. State is optional. `value="a"` is only the start value. Pass a live value and a handler to follow and control it: `value={tab} onValueChange={({ value }) => tab.set(value)}`. The same goes for `open`, `checked` and `pressed`.
7. Handlers get the details directly, not an event. The page shows a change at once and tells the feature afterwards.
8. Parts with a surrounding item take its `value` over, so `Accordion.ItemTrigger` needs none.
9. For an exit animation, style `[data-state="closed"]` with a CSS animation or transition. The part stays until it has ended.
10. Put space, color and size on `Content`, not on `Positioner`, which only places it.
11. There is no `Portal`. Parts that open already appear above everything else, so `z-index` is not needed.
12. `[data-scope]` parts with `hidden` stay hidden even if you set `display`.
13. Without the default style, drawn controls are invisible until you give them a size: `Checkbox.Control`, `Switch.Control` and `Switch.Thumb`, `RadioGroup.ItemControl`, `Slider.Track`, `Slider.Range` and `Slider.Thumb`, `Progress.Track` and `Progress.Range`, `Splitter.ResizeTrigger`. Show `[data-focus-visible]` on the first four and `:focus-visible` everywhere else.
14. `DatePicker.Table`, `DatePicker.RangeText` and `Pagination.List` fill themselves, so a server feature does not delay them. Style what they add, such as `[data-scope="date-picker"][data-part="table-cell-trigger"]`. The reference marks those parts.

## Components

{{components}}

Everything at once, as JSON: [reference/index.json](reference/index.json)

## Plain elements

They have a look but no behavior, and need no page code. Every attribute and event of an element works, and `as` turns them into another one.

{{elements}}
