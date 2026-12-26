# Pages and links

A feature with a `route` shows only on that page:

```tsx
export const TaskPage = defineFeature("task")
  .route("/tasks/:id")
  .title(({ params }) => `Task ${params().id}`)
  .render(({ params }) => <h1>Task {params().id}</h1>);
```

Say in the HTML where these features go. Everything else, such as a menu, stays on every page:

```html
<nav data-harpy-feature="menu"></nav>
<main data-harpy-routes></main>
```

With a `main.ts`, that is `mount([Home, Tasks, TaskPage], "main")`.

**Links are plain links**: `<a href="/tasks/7">`. Harpy shows the new page in place, in about one frame. The back button, scroll positions, the focus and opening in a new tab work as everywhere on the web.

| Path | Fits |
| --- | --- |
| `/tasks/:id` | `/tasks/7`, with `params().id` |
| `/tasks/:id?` | `/tasks` too, where `id` is missing |
| `/help/*` | `/help` and everything below it |
| `/*` | Whatever no other route fits. The server answers with the status 404 |

- **The best fit wins**, whatever the order: `/tasks/new` comes before `/tasks/:id`.
- **Two features on one page:** give one an element of its own, such as `<aside data-harpy-feature="task-list">`. It shows whenever its route fits, next to the other one.
- **`url()`** is the address, live, as a [`URL`](https://developer.mozilla.org/docs/Web/API/URL). Mark the current link with `aria-current={url().pathname === "/tasks" ? "page" : null}`. Keep filters and searches in it, with `url().searchParams.get("name")`, so that people can share them and go back to them.
- **`navigate(url)`** opens a page from code: `navigate("/tasks")`, or `navigate("?name=x", { history: "replace" })` to leave no trace in the history. If only the part after `?` changes, focus and scroll position stay.
- **From `/tasks/1` to `/tasks/2`** the feature stays, and only what depends on `params` changes. What `createState` holds stays too.
- **Leaving a page** removes its view. The state of the feature stays, and `createState` in `render` starts again.
- **Other addresses**, such as `/sign-out`, go to the server. Your own `routes` in `serveApp` come before pages.
- **Every page can be opened directly.** The server sends it with its title and the content of its `runOn.server` and `runOn.both` features.
- **A far server:** pointing at a link already loads the state for its page, so `runOn.both` pages often show without a wait. Until a page is there, the one before stays, and its element gets `data-harpy-waiting` after 200 ms.
- **Agents in the browser** get a tool `navigate` with all routes and what `describe` says about them. Write the path and that text as plain strings, because Harpy reads them without running the feature.

This builds on the browser's [Navigation API](https://web.dev/blog/baseline-navigation-api), which all major browsers have since January 2026. In an older one, each link loads its page from the server, and background features then start again.

`bun run example:routes` shows all of this.
