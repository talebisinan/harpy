# @harpy/ui compared with React Aria, Radix and Ark UI

`@harpy/ui` covers many common components and works with native forms. It has no [data table](#6-table-with-sorting-selection-and-keys), which React Aria has. It has no [toolbar or menubar](#8-toolbar-and-menubar): React Aria has a toolbar, Radix Primitives has both, and neither was found in the Ark UI docs. It is made for left-to-right, English pages. Whether it is faster than them has not been measured.

Compared on 27 December 2026:

| Library | Version |
| --- | --- |
| `@harpy/ui` | [0.1.0, marked private](../packages/ui/package.json) |
| React Aria | [`react-aria-components` 1.23.0](https://registry.npmjs.org/react-aria-components/latest), [`react-aria` 3.54.0](https://registry.npmjs.org/react-aria/latest), [`react-stately` 3.52.0](https://registry.npmjs.org/react-stately/latest) |
| Radix Primitives (unstyled parts) | [`radix-ui` 1.10.1](https://registry.npmjs.org/radix-ui/latest) |
| Radix Themes (styled components) | [`@radix-ui/themes` 3.3.0](https://registry.npmjs.org/@radix-ui/themes/latest) |
| Ark UI | [`@ark-ui/react` 5.40.3](https://registry.npmjs.org/@ark-ui/react/latest) |

"Not found in the docs" means that the linked page or index did not show it. It does not mean that it cannot be done.

## Components

| | @harpy/ui | React Aria | Radix Primitives / Themes | Ark UI |
| --- | --- | --- | --- | --- |
| Range | [40 components](../packages/ui/README.md) and plain styled elements | [Component index](https://react-aria.adobe.com/llms.txt) | [30 component pages](https://github.com/radix-ui/website/tree/main/data/primitives/docs/components) / [Themes export list](https://unpkg.com/@radix-ui/themes@3.3.0/src/components/index.tsx) | [52 components](https://ark-ui.com/llms.txt) |
| Data table | [None](../packages/ui/src/definitions.ts). A plain `<table>` [gets the style](../packages/ui/llms.txt) | [Sorting](https://react-aria.adobe.com/Table), selection and column resizing | Primitives: [not found in the docs](https://github.com/radix-ui/website/tree/main/data/primitives/docs/components). Themes: a [semantic table for presenting data](https://www.radix-ui.com/themes/docs/components/table) | [Not found in the docs](https://ark-ui.com/llms.txt) |
| Very long lists | [No virtualization in Listbox, Select or Combobox](../packages/ui/src/definitions.ts). [`<VirtualList>`](large-lists.md) is separate | [Virtualizer](https://react-aria.adobe.com/Virtualizer) for ListBox, GridList and Table | Primitives: [not found in the docs](https://github.com/radix-ui/website/tree/main/data/primitives/docs/components). Themes: the changelog records [a scrollbar fix for long item lists](https://raw.githubusercontent.com/radix-ui/themes/main/packages/radix-ui-themes/CHANGELOG.md) (2.0.0) | Virtualized [Combobox](https://ark-ui.com/llms.txt/components/combobox), [Select](https://ark-ui.com/examples/virtualized-select) and [Tree View](https://ark-ui.com/llms.txt/components/tree-view) examples |
| Toolbar, menubar | [Neither](../packages/ui/src/definitions.ts) | [Toolbar](https://react-aria.adobe.com/Toolbar). Menubar: [not found in the docs](https://react-aria.adobe.com/llms.txt) | [Toolbar](https://www.radix-ui.com/primitives/docs/components/toolbar) and [Menubar](https://www.radix-ui.com/primitives/docs/components/menubar) | [Not found in the docs](https://ark-ui.com/llms.txt) |
| Time field | [None](../packages/ui/src/definitions.ts) | [TimeField](https://react-aria.adobe.com/TimeField) | Primitives: [not found in the docs](https://github.com/radix-ui/website/tree/main/data/primitives/docs/components). Themes: not found in its [export list](https://unpkg.com/@radix-ui/themes@3.3.0/src/components/index.tsx) | [Date Input](https://ark-ui.com/llms.txt/components/date-input) with hours, minutes and seconds |
| Reordering items | [None](../packages/ui/src/definitions.ts) | [Drag and drop](https://react-aria.adobe.com/dnd), including reordering | Primitives: [not found in the docs](https://github.com/radix-ui/website/tree/main/data/primitives/docs/components). Themes: not found in its [export list](https://unpkg.com/@radix-ui/themes@3.3.0/src/components/index.tsx) | A collection [`reorder` method](https://ark-ui.com/llms.txt/collections/list-collection); drag or keyboard reordering [not found in the index](https://ark-ui.com/llms.txt) |
| Command palette | No component; a Dialog with a Combobox works (see below) | [Example](https://react-aria.adobe.com/Autocomplete) | Primitives: [not found in the docs](https://github.com/radix-ui/website/tree/main/data/primitives/docs/components). Themes: not found in its [export list](https://unpkg.com/@radix-ui/themes@3.3.0/src/components/index.tsx) | [Command Menu example](https://ark-ui.com/examples/command-menu) |

## Accessibility

| | @harpy/ui | React Aria | Radix Primitives / Themes | Ark UI |
| --- | --- | --- | --- | --- |
| Stated basis | [Focus, keyboard and screen reader support built in](../packages/ui/llms.txt); an [automated axe check](../test/browser/ui.test.ts) of a demo app | [WAI-ARIA and the ARIA Authoring Practices](https://react-aria.adobe.com/quality) | Primitives: [WAI-ARIA authoring practices](https://www.radix-ui.com/primitives/docs/overview/accessibility) | [WAI-ARIA design patterns](https://raw.githubusercontent.com/chakra-ui/ark/main/README.md) |
| Screen reader testing | No record of testing with a screen reader was found in this project | [Lists VoiceOver, JAWS, NVDA and TalkBack](https://react-aria.adobe.com/quality) | The Primitives philosophy [names VoiceOver, JAWS and NVDA](https://raw.githubusercontent.com/radix-ui/primitives/main/philosophy.md) | [States that components are tested with screen readers](https://raw.githubusercontent.com/chakra-ui/ark/main/README.md) |
| High contrast (forced colors) | In the [default style](../packages/ui/src/style), [tested](../test/browser/ui-forced-colors.test.ts) | In example styles, such as [Switch](https://react-aria.adobe.com/Switch.md); the library has [no styles](https://react-aria.adobe.com/styling) | [Not found in the Primitives styling guide](https://www.radix-ui.com/primitives/docs/guides/styling); [not found in the Themes stylesheet](https://unpkg.com/@radix-ui/themes@3.3.0/styles.css) | [Not found in the styling guide](https://ark-ui.com/llms.txt/guides/styling) |
| Reduced motion | In the [default style](../packages/ui/src/style/motion.css) | In the [Sheet source](https://raw.githubusercontent.com/adobe/react-spectrum/react-aria-components@1.23.0/packages/react-aria-components/src/Sheet.tsx) and some [example styles](https://raw.githubusercontent.com/adobe/react-spectrum/react-aria-components@1.23.0/starters/docs/src/Disclosure.css) | Primitives: [not found in the styling guide](https://www.radix-ui.com/primitives/docs/guides/styling). Themes: animations of dialogs, popovers and tooltips are behind the setting in the [3.3.0 stylesheet](https://unpkg.com/@radix-ui/themes@3.3.0/styles.css) | In a repository [example style](https://raw.githubusercontent.com/chakra-ui/ark/main/.storybook/modules/marquee.module.css); [not found in the animation guide](https://ark-ui.com/llms.txt/guides/animation) |
| Languages and right-to-left | Left-to-right; built-in texts are English (gap 4) | [30+ languages, right-to-left interactions](https://react-aria.adobe.com/quality) | Primitives: [Direction Provider](https://www.radix-ui.com/primitives/docs/utilities/direction-provider) for direction; an app-wide locale was [not found on that page](https://www.radix-ui.com/primitives/docs/utilities/direction-provider) | [LocaleProvider](https://ark-ui.com/llms.txt/utilities/locale) sets locale and direction |

## Keyboard use

| | @harpy/ui | React Aria | Radix Primitives / Themes | Ark UI |
| --- | --- | --- | --- | --- |
| Keys documented | For 24 of 39 reference pages of components, such as [Tabs](../packages/ui/reference/tabs.md); 15 have no key list, such as [Listbox](../packages/ui/reference/listbox.md) | For example [Table](https://react-aria.adobe.com/Table) | Primitives: key tables such as [Select](https://www.radix-ui.com/primitives/docs/components/select). Themes: [not found on the Table page](https://www.radix-ui.com/themes/docs/components/table) | Such as [Select](https://ark-ui.com/llms.txt/components/select); no key list [found on the Listbox page](https://ark-ui.com/llms.txt/components/listbox) |
| Typing to jump to an item | [Select](../packages/ui/reference/select.md), [Tree View](../packages/ui/reference/tree-view.md); a `typeahead` option on [Listbox](../packages/ui/reference/listbox.md) | [GridList](https://react-aria.adobe.com/GridList) | [Select](https://www.radix-ui.com/primitives/docs/components/select) | [Select](https://ark-ui.com/llms.txt/components/select) |
| Arrow keys in a table or toolbar | Neither component [exists](../packages/ui/src/definitions.ts) | [Table](https://react-aria.adobe.com/Table) and [Toolbar](https://react-aria.adobe.com/Toolbar) | [Toolbar](https://www.radix-ui.com/primitives/docs/components/toolbar) | [Not found in the docs](https://ark-ui.com/llms.txt) |

## Theming

| | @harpy/ui | React Aria | Radix Primitives / Themes | Ark UI |
| --- | --- | --- | --- | --- |
| Styles included | None needed; an [optional default style](../packages/ui/README.md) | [None](https://react-aria.adobe.com/styling); [example code to copy](https://react-aria.adobe.com/getting-started) | Primitives: [none](https://www.radix-ui.com/primitives/docs/guides/styling). Themes: [pre-styled](https://www.radix-ui.com/themes/docs/overview/getting-started) | [Functional styles only](https://ark-ui.com/llms.txt/guides/styling); the guide points to Park UI for ready styles |
| What to style | [`data-scope`, `data-part` and state attributes](../packages/ui/README.md) | [Class names and data attributes](https://react-aria.adobe.com/styling) | Primitives: [`className` and `data-state`](https://www.radix-ui.com/primitives/docs/guides/styling) | [`data-scope`, `data-part` and state attributes](https://ark-ui.com/llms.txt/guides/styling) |
| Changing the look | [CSS variables, any app rule wins, light and dark](../packages/ui/llms.txt) | [Your own CSS or Tailwind](https://react-aria.adobe.com/styling) | Themes: [accent, gray, radius and scaling](https://www.radix-ui.com/themes/docs/components/theme) | [Any styling solution](https://ark-ui.com/llms.txt/guides/styling) |

## Documentation

| | @harpy/ui | React Aria | Radix Primitives / Themes | Ark UI |
| --- | --- | --- | --- | --- |
| For people | A [reference page per component](../packages/ui/reference) and a showcase built [locally](../packages/ui/README.md) | [Pages with examples and API tables](https://react-aria.adobe.com/Select) | [Primitives pages](https://www.radix-ui.com/primitives/docs/components/select), [Themes pages](https://www.radix-ui.com/themes/docs/components/table) | [Pages per component](https://ark-ui.com/llms.txt) for React, Vue, Svelte and Solid |
| For AI agents | [`llms.txt`](../packages/ui/llms.txt) in the package | [MCP server, agent skills, `llms.txt`](https://react-aria.adobe.com/ai) | [Markdown pages](https://www.radix-ui.com/primitives/docs/components/select.md); an `llms.txt` or MCP server was [not found in the introduction](https://www.radix-ui.com/primitives/docs/overview/introduction) | [`llms.txt`](https://ark-ui.com/llms.txt) and an [MCP server](https://ark-ui.com/llms.txt/ai/mcp-server) |

## Gaps of @harpy/ui

In order of importance to app developers. What is there but silently wrong or unusable comes before what is missing.

### 1. Form data wrong or lost (closed)

- **Why first:** wrong data is saved and nobody is told.
- **Before:** Combobox sent the label, or an empty text with several choices. A German-formatted NumberInput read "1234.5" as 12345. After a reset, Select showed its first value but sent nothing. An empty RatingGroup sent "-1", so `required` never complained.
- **Now:** form controls send what they show, return to their first value on reset, respect `required`, `disabled` and `readOnly`, and take over the state of a `Field`. [Test](../test/browser/ui-forms.test.ts).
- **Still to know:** a Combobox with one choice sends the label by default. Set [`formValue="value"`](../packages/ui/reference/combobox.md) to send the value. A NumberInput sends formatted text unless you set [`valueFormat="number"`](../packages/ui/reference/number-input.md).

### 2. Long option lists were slow (closed)

- **Why second:** lists of countries, customers or products became unusable, and an app could only shorten them.
- **Before:** each key press or choice read the whole list again, once for every option.
- **Now:** the page is read and written only for what changed. [Test](../test/browser/ui-long-lists.test.ts).
- **Still to know:** the time still grows with the number of options, and these components do not virtualize (gap 7).

### 3. High contrast (closed)

- **Why third:** people who use forced colors could not see whether a box was checked or which option was highlighted, in every app with the default style.
- **Before:** checkboxes, radios, the slider thumb, progress, the selected tab and day and the highlighted option were invisible, and a switch looked the same on and off.
- **Now:** the default style draws these states in system colors. [Test](../test/browser/ui-forced-colors.test.ts).
- **Still to know:** this is the default style only. Your own style has to do the same.

### 4. Language, labels and right-to-left

- **Why here:** it is wrong in every app that is not in left-to-right English, for every person who uses it.
- With `dir="rtl"` on the page, or even on `Tabs.Root`, Tabs write `dir="ltr"` over it, ArrowRight still goes from the second tab to the third as on a left-to-right page, and the switch thumb leaves its track (seen in Chromium). No component [passes on a direction](../packages/ui/src/page/host.ts).
- With `lang="de"`, a calendar shows "December 2026". A [`locale`](../packages/ui/src/definitions.ts) on DatePicker gives "Dezember 2026", but its button is still called "Switch to previous month". An `aria-label` of your own replaces that one; there is no [`translations` option](../packages/ui/src/definitions.ts) for the rest.

### 5. No record of screen reader testing

- **Why here:** the library says screen reader support is built in, and an app developer relies on that. An automated check cannot hear what a screen reader says.
- No record of testing with VoiceOver, JAWS, NVDA or TalkBack was found in this project. React Aria, Radix Primitives and Ark UI each name or state such testing (see the Accessibility table).

### 6. Table with sorting, selection and keys

- **Why here:** many business apps need one, and each has to build sorting, selection, keys and screen reader states itself.
- There is [no Table component](../packages/ui/src/definitions.ts), only a look for plain tables.

### 7. Long option lists are not virtualized

- **Why here:** with many thousands of options, the time to open and use the list keeps growing, and an app can only shorten or filter it.
- [Listbox, Select and Combobox do not virtualize](../packages/ui/src/definitions.ts): every option is in the page, and time grows with their number (see gap 2).
- [`<VirtualList>`](large-lists.md) does not solve this. It shows plain rows and gives an option list no selection, keys or screen reader states.

### 8. Toolbar and menubar

- **Why here:** keyboard users of editors pass every button with Tab. Everything can still be reached, so this slows people rather than stopping them.
- Three buttons in a `role="toolbar"` are three tab stops, and ArrowRight with one menu open does not open the next one (seen in Chromium). A [ToggleGroup](../packages/ui/reference/toggle-group.md) covers toggles only.

### 9. Announcements an app can make

- **Why here:** screen reader users do not hear "Saved" or "3 rows deleted" unless the app uses a toast or its own live region, which is a few lines.
- Some components announce their own changes, but [`@harpy/ui` exports no announcer](../packages/ui/src/index.ts).

### 10. Time field

- **Why here:** booking and calendar apps need it, but a native `<input type="time">` is a usable way around.
- DatePicker has [no time part](../packages/ui/src/definitions.ts).

### 11. Reordering with the keyboard

- **Why here:** boards and ordered lists need it. An app can offer "move up" and "move down" buttons, but drag and drop that works by keyboard is hard to build.
- There is [no component or option for it](../packages/ui/src/definitions.ts).

### 12. Missing props

- **Why here:** each one hurts only the apps that need it.
- For example, [not offered](../packages/ui/src/definitions.ts): Drawer `snapPoints`, PinInput `autoSubmit` and `pattern`, NumberInput `inputMode`, Tooltip `closeOnScroll`.

### 13. Reference pages without keys

- **Why here:** the keys work or not regardless, but developers and agents cannot look them up.
- 15 of 39 component pages have no key list, among them [Listbox](../packages/ui/reference/listbox.md), [Splitter](../packages/ui/reference/splitter.md) and [Toast](../packages/ui/reference/toast.md).

### 14. Further components

- **Why last:** few apps need each of them.
- [Not included](../packages/ui/src/definitions.ts), for example: tour, floating panel, QR code, signature pad, angle slider, image cropper and timer. Ark UI [lists these](https://ark-ui.com/llms.txt).

### Not counted: command palette

A `Dialog` with a `Combobox` works as one (tried in Chromium with Enter, the mouse and Escape). There is no ready-made example or global shortcut, but an app can build it today:

- Control the dialog with `open`, and render the `Combobox` only while the dialog is open. A `Combobox` that is always there and always open inside the dialog does not react to the mouse.
- Give the `Combobox` `open` and `inputBehavior="autohighlight"`, so that Enter runs the first match.
- Run the command in `onValueChange` and close the dialog. A palette that stays open does not report the same command twice in a row.
- Close the dialog in the `Combobox`'s `onOpenChange` too, or Escape has to be pressed twice.

## Speed

Script time in milliseconds before and after gap 2 was closed, in Chromium on one computer, median of 5 runs.

| 4,000 options | Listbox | Select | Combobox |
| --- | --- | --- | --- |
| One ArrowDown, before | 1,030 | 595 | 1,011 |
| One ArrowDown, after | 45 | 39 | 45 |
| Choosing with Enter, before | 670 | 1,147 | 1,372 |
| Choosing with Enter, after | 49 | 44 | 84 |

Opening a Select with 5,000 options went from 1,146 ms to 244 ms until painted.

These numbers compare `@harpy/ui` with itself. No speed comparison with React Aria, Radix or Ark UI was made, so "fastest" is unproven.
