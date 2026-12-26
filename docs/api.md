# API overview

Everything you can import from `@harpy/harpy` and `@harpy/bun`, and the steps of a feature that have a name of their own.

| Name | What it does |
| --- | --- |
| `createState(value)` | Holds a value. Read it with `count()`, change it with `count.set` or `count.update` |
| `state.is(value)` | Whether a state holds this value. Wakes a reader only when its answer changes, so `selected.is(row.id)` stays cheap in long lists |
| `computed(fn)` | Computes a value from others and caches it |
| `effect(fn)` | Runs now, and again after anything it read changes |
| `untracked(fn)` | Reads without reacting to later changes |
| `onCleanup(fn)` | Runs when the surrounding component, row or effect ends, and before an effect runs again. Reading a state in it wakes nothing |
| `defineFeature(name)` | Starts a feature. Each [step](features.md) says one thing about it |
| `.follow(name, feature)` | Gives the views of a feature the state of another one, live and only to read |
| `batch(action)` | Shows everything that `action` changes in one frame, also in other features |
| `send(feature, message, payload)` | Sends a message and returns its outcome. Inside a feature, `send(message, payload)` sends one of its own |
| `mount(feature, "#app", { showLastScreen })` | Shows a feature or a plain view in an element, and returns a function that removes it. Of a list of features, it shows the one whose `route` fits |
| `openWebSocket(url, onMessage)` | Opens a WebSocket that comes back by itself, and calls back for every message |
| `openEventSource(url, onMessage)` | The same for server-sent events |
| `.acceptWebSocket("/path", onMessage)` | Lets other programs open a WebSocket to a server feature |
| `authorize(user)` | Says who may use a feature or send a message |
| `serveApp({ directory, authenticate, database, debug })` | Builds and serves the page, its background code and its server features. With `bun --hot`, it also [follows your changes](apps.md#instant-reload) |
| `handleRequests({ directory, watch })` | Builds an app whose features all run in the browser, and answers for its pages and code [in a server of your own](apps.md#in-a-server-of-your-own) |
| `harpy build [serve.ts] [--outdir dist] [--compile]` | Writes [a server that starts without building](apps.md#production) |
| `<For each key>` | A list whose rows keep their nodes when they move |
| `<VirtualList each>` | A list for a lot of data, whose rows show whatever is at their position. Also for [long lists](lists.md#loading-a-page-at-a-time) that are not in memory |
| `<Show when fallback keepAlive>` | Conditional content, which can come back as it was |
| `<ErrorBoundary fallback>` | Content that is replaced by the fallback when it fails |
