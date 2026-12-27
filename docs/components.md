# UI components

`@harpy/ui` has 40 accessible components, such as dialogs, menus, selects and tabs. They have no style of their own, so you can design them freely. For a finished look, add `import "@harpy/ui/style.css"`, which also has buttons, cards, badges and page layouts. See [its README](../packages/ui/README.md), or run `bun run showcase` for a page with everything on it.

To see what it lacks, read [how it compares with React Aria, Radix and Ark UI](ui-comparison.md).

`serveApp` loads every `.css` file that an app imports, before the page shows. Those of the app win over the default style.

`bun run example:ui` writes a demo page with two looks for the same markup.

A custom element of your own works too. `prop:name={value}` sets a property, and the handler of a custom event finds its data in `detail`.
