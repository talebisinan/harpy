# Development and builds

## A new app

```sh
bun run create ../my-app   # in a checkout of Harpy
cd ../my-app
bun run dev
```

This sets up a small app with a list of tasks: a feature with its schema, its views, a SQLite database, the default style, a test in a real browser and notes for AI agents. Harpy is not published yet, so its packages are copied into the app, in `harpy-packages/`.

## Add Harpy to an existing project

Harpy isn't on npm yet, so add it as a Git submodule and let Bun find its packages:

```sh
git submodule add https://github.com/talebisinan/harpy.git lib/harpy
```

```jsonc
// package.json
{
  "workspaces": ["lib/harpy/packages/*"],
  "dependencies": {
    "@harpy/harpy": "workspace:*",
    "@harpy/bun": "workspace:*",
    "@harpy/ui": "workspace:*" // only for the components
  }
}
```

```jsonc
// tsconfig.json
{ "compilerOptions": { "jsx": "react-jsx", "jsxImportSource": "@harpy/harpy" } }
```

Keep the app in a folder of its own, such as `app/`. Harpy takes every feature below the folder that it serves, and `lib/harpy` has some in its examples.

## The files of an app

Three files are enough:

```html
<!-- index.html -->
<!doctype html>
<div data-harpy-feature="basket"></div>
<script type="module" src="/harpy/page.js"></script>
```

```tsx
// basket.feature.tsx
export const Basket = defineFeature("basket").render(() => <p>Your basket is empty</p>);
```

```ts
// serve.ts
await serveApp({ directory: import.meta.dir });
```

The page says where each feature goes. Add a `main.ts` or `main.tsx` when the page has code of its own, or to choose when features appear. It then mounts all of them: `mount(Basket, "#basket")`.

### Instant reload

Start the app with Bun's `--hot`, and every change shows as soon as you save it:

```sh
bun --hot serve.ts
```

| You change | What happens |
| --- | --- |
| Styles | The page takes them over and stays as it is |
| A `runOn.server` feature | It starts again in the page, which stays as it is |
| Any other code, or `index.html` | The page loads again |

- **States stay.** Every feature goes on with the state it had, wherever it runs, and the page stays scrolled to the same place. States that hold more than plain JSON, such as dates, start over.
- **A state starts over** if you change its start value or an `inputSchema` of the feature. To start over yourself, refresh the page. For server features, restart the server.
- **What a view remembers by itself is lost** when it starts again: `createState` in `render`, typed text, an open dialog.
- **A problem in the code** covers the page until you solve it. The app behind it keeps running.
- Server code that you change runs again from the top, including `serve.ts`. A database in memory is empty afterwards, so use a file.
- Without `--hot`, nothing is watched and the page gets no script for reloading.

### Production

`bun serve.ts` builds the app each time it starts. For production, build it once:

```sh
harpy build serve.ts   # or `bun run build` in an app from the starter
bun dist/serve.js
```

`dist/` then has the whole app: the page, its styles, the background code, the server features, and the parts of installed packages that they use. Copy that folder to a server that has Bun. It needs no `node_modules` and no source files.

- **`serve.ts` stays as it is.** Its options, such as `port` and `database`, are read when the server starts. Keep it in the same folder as `index.html`.
- **Building runs none of your code**, so it opens no database and needs no secrets.
- **Files that your own code reads** while it runs are not in the build. `import.meta.dir` is the folder of the build there, so do not look for a database next to your source code. Name its place in an environment variable.
- **`debug`** works only without a build.
- `--outdir` writes to another folder. Building again removes the last build from it and nothing else.
- Errors on the server point to your source files, because each file has a source map next to it.

`harpy build --compile` makes one program of it, `dist/serve`, with [Bun's ahead-of-time compiler](https://bun.com/docs/compiler/aot). It runs without Bun and without any other file. This needs Bun 1.5 and is experimental there.

`examples/tasks` with Bun 1.5 on 2 cores, and 100 tasks in the list:

| | `bun serve.ts` | Build | Compiled |
| --- | --- | --- | --- |
| Start until the first page | 188 ms | 72 ms | 16 ms |
| Memory after the start | 69 MB | 41 MB | 34 MB |
| Memory after the test | 142 MB | 114 MB | 89 MB |
| Messages per second | 25,900 | 27,900 | 28,600 |
| Pages per second | 1,180 | 1,200 | 1,560 |

- Messages per second differ by less than they vary between runs. With a single task in the list, the compiled server handled fewer of them than the build: 32,800 instead of 40,000.
- Compile on the kind of system that the program is for. Linux on x64 cannot make one for a Mac.
- Code without types, as in some packages, can run slower than in a normal build. Measure your own app.

### In a server of your own

An app whose features all run in the browser needs a server only for its pages and code. `handleRequests` serves those, so you can add the app to the server that has your data:

```ts
import { handleRequests } from "@harpy/bun";

const app = await handleRequests({ directory: import.meta.dir });
Bun.serve({
  routes: { "/api/orders": listOrders },
  fetch: request => app.fetch(request),
});
```

- **`app.fetch` answers** with the page for every path that the app shows something at, with its code and styles, and with a 404 for everything else. Give it the requests that your own routes leave over.
- **The features get their data from your server**, with `fetch`, a [WebSocket](live-data.md) or an `EventSource`, and its cookies come along.
- **An app with server features is refused**, because they need connections that only `serveApp` accepts.
- **`watch: true`** builds the app again when its code changes, so the next visit gets it. Pages that are open stay as they are, and `app.stop()` ends the watching. There is no [instant reload](#instant-reload) and no [debugging view](debugging.md) this way.
