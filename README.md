# Harpy

A full-stack TypeScript UI framework for [Bun](https://bun.com), with JSX and reactive state.

You build an app from **features**. A feature is a state, the actions that change it, and a view. By default it runs in a Web Worker, so its code doesn't block the page. You can also run it on the page's main thread or on the server, by changing one line.

> **Status:** version 0.1.1. The API can still change, and Harpy isn't on npm yet.

## Example

A counter that everyone who opens the page shares:

```tsx
// counter.feature.tsx
import { defineFeature, runOn } from "@harpy/harpy";

export const Counter = runOn.server(
  defineFeature("counter")
    .state(0)
    .action("increment", "Add one", count => count + 1)
    .render(({ state, send }) => (
      <button onClick={() => send("increment")}>Clicked {state()} times</button>
    )),
);
```

```html
<!-- index.html -->
<!doctype html>
<div data-harpy-feature="counter"></div>
<script type="module" src="/harpy/page.js"></script>
```

```ts
// serve.ts
import { serveApp } from "@harpy/bun";

const server = await serveApp({ directory: import.meta.dir });
console.log(`Open ${server.url}`);
```

There is no API to write between the page and the server. Harpy sends the click over a WebSocket, and updates the number in every open page.

## Where a feature runs

| Code | Runs in | Use it for |
| --- | --- | --- |
| `defineFeature(…)` | A Web Worker | Most features |
| `runOn.page(…)` | The page's main thread | Dragging, animation, direct access to the DOM |
| `runOn.server(…)` | The server | Shared or stored data |
| `runOn.both(…)` | The server and the browser | Shared data that should update without waiting for the network |

[Choosing where a feature runs](docs/where-features-run.md) has the details.

## Features

| Feature | Details |
| --- | --- |
| [Reactive JSX](docs/how-it-works.md) | Components run once. When a value changes, only the text or attribute that uses it is updated |
| [Actions](docs/features.md) | Every change goes through a named action, validated with Zod, Valibot or ArkType |
| [Forms](docs/features.md#forms) | A form is sent as one action, with an error message for each field |
| [Routing](docs/pages-and-links.md) | Path parameters, plain links and browser history |
| [Lists and databases](docs/lists.md) | Load, save and page through items with your own SQL. There is no ORM |
| [Live data](docs/live-data.md) | WebSockets and server-sent events |
| [Permissions](docs/sign-in.md) | Decide who can use a feature or an action. You bring the sign-in |
| [AI agents](docs/agents.md) | Agents can call the same actions, through MCP on the server or WebMCP in the browser |
| [UI components](docs/components.md) | 40 accessible components, such as dialogs, menus and date pickers, with an optional default style |
| [Development and builds](docs/apps.md) | Reload on save that keeps the state, production builds, and a single executable |

## Create an app

You need Bun. Harpy is tested with version 1.5.

```sh
git clone https://github.com/talebisinan/harpy.git
cd harpy
bun install
bun run create ../my-app

cd ../my-app
bun run dev
```

You get a small task list with a SQLite database, a browser test and the default style. To use Harpy in a project you already have, see [Add Harpy to an existing project](docs/apps.md#add-harpy-to-an-existing-project).

## Learn more

- [Getting started](docs/getting-started.md): create an app and add your first feature
- [Structuring an app](docs/structure.md): how to split up a feature that has outgrown one file
- [Examples](examples): ten small apps to read and run
- [All documentation](docs/README.md)

## Performance

**Heavy code doesn't freeze the page.** In this test, a click starts a computation of 1.5 seconds. The page can't scroll or react to input while it is frozen:

| The feature runs in | Longest freeze |
| --- | --- |
| A Web Worker (default) | 17 ms, about one frame |
| The page's main thread | 1,472 ms |

**Large lists update quickly.** This is the time from a click that replaces all 10,000 rows until the screen shows the new ones:

| Component | Time |
| --- | --- |
| `<VirtualList>`, which updates the visible rows first | 22 to 46 ms |
| `<For>`, which updates every row at once | 1,328 to 1,396 ms |

[Benchmarks](docs/benchmarks.md) explains how these were measured, and has the rest of the results.

## Contributing

[Working on Harpy](CONTRIBUTING.md) explains the tests and the packages.

## License

[MIT](LICENSE)
