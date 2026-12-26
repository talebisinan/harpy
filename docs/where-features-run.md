# Choosing where a feature runs

By default, a feature runs in a Web Worker, which these pages call "in the background". Wrap it in `runOn` to run it somewhere else:

```tsx
export const Drag = runOn.page(defineFeature("drag") /* ... */);
export const Orders = runOn.server(defineFeature("orders") /* ... */);
```

| Place | Good for |
| --- | --- |
| *(nothing)*, in a Web Worker | Most features. Their code can't block the page |
| `runOn.page`, the main thread | Dragging, animation, code that needs the DOM |
| `runOn.server` | Features built around stored or shared data |
| `runOn.both`, server and browser | The same, with changes that show before the server has answered |

All features in one file run in the same place. The page never receives the code of a server feature. In the browser, each open page has its own state. On the server, a feature has one state that every page and every agent shares, unless you give each user [a state of their own](sign-in.md). View-only state in `render` always belongs to one page.

## One heavy function

A feature on the main thread can still run a single slow function in a worker. Mark it with `runOn.background`, and export it from a file that ends in `.background.ts`:

```ts
export const findRoute = runOn.background((map: RoadMap, from: string, to: string) => search(map, from, to));
```

Call it like any other function. It returns a promise, and an error in it rejects the promise:

```ts
route.set(await findRoute(map, "Bern", "Oslo"));
```

Several calls run at the same time. Arguments and results are copied, so they have to be plain data, and very small functions are faster without `runOn`. On the server, the function runs in place.

## `runOn.both`

The feature runs on the server and in every browser. A browser shows a change at once and the server decides. If the server refuses a message, the browser takes the change back.

```tsx
export const Tasks = runOn.both(
  defineFeature("tasks")
    .state(loadTasks())
    .action("addTask", { description: "Add a task", inputSchema: Task }, addTask) // in the browser and on the server
    .after("addTask", task => saveTask(task)) // on the server only
    .render(/* ... */),
);
```

- The function in `action` must depend on nothing but its arguments: no clock, no randomness. Put new ids and times in the message.
- The browser's copy leaves out `after`, `authorize`, `repository`, the start value of `state`, and everything only they use. Harpy stops the build if it cannot tell them apart. Everything else, and the whole state, reaches every browser.
- Changes made offline are sent when the connection returns, and are applied once. Without a database, a restart of the server before it can confirm them is an exception. They are lost if the page is closed first.
- `after` happens once the change was accepted. If saving fails there, the sender learns it, but the change stays in memory until the server restarts.

## Several features in one frame

Each feature updates the page as soon as it can. When a mix would look wrong, such as a new item next to an old total, say so:

```tsx
batch(() => {
  send(Basket, "addItem", item);
  send(Totals, "add", item.price);
});
```

The page shows everything these messages change in one frame, wherever the features run. That includes messages they send on, and the sender's own changes. What a feature does later, for example after waiting for a database, comes on its own.

The slowest feature sets the pace, so use it only where a mix would be wrong. After half a second the page shows what it has.
