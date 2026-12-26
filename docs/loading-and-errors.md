# Loading and errors

What people see while a feature loads, while the network is slow, and when something fails.

## Slow networks

Clicks in a server feature wait for the network. For a form, keep the typing in a background feature and `send` the finished result, as `examples/places/task-form.feature.tsx` does.

If the connection drops, the page stays usable and unsent events are delivered once it is back. A page that is away for more than 30 seconds starts its server features again. While a page waits for an answer, its container has the attribute `data-harpy-waiting`. While it is disconnected, it has `data-harpy-offline`. Style them as you like.

## Server-rendered first page

The server can send its features as finished HTML, so there is something to see before any script has loaded. Name the feature on its element:

```html
<div id="orders" data-harpy-feature="orders">Loading…</div>
```

- It works for `runOn.server` and `runOn.both`, with the state and the rights of the person who asks. A page for somebody who signed in is not stored by the browser.
- The feature replaces that HTML in one frame. Early clicks count under [the same rule as below](#showing-the-last-screen).
- If a state takes longer than a second to load, the page goes out without that feature. What you wrote inside the element stays until the feature is there.
- Making the HTML runs `render` on the server, so it must not change anything. `send` does nothing there.

## Showing the last screen

On a later visit, a feature can show what it looked like the last time while it loads:

```ts
mount(Orders, "#orders", { showLastScreen: true });
```

- **The switch:** the feature replaces the last screen in one frame. The container has the attribute `data-harpy-last-screen` until then.
- **Early clicks and typing** are kept and repeated once the feature draws the very same screen. If anything on it has changed in the meantime, only links and typed text count, the text if the field has a `name`, `id`, `aria-label` or `placeholder` of its own. Other clicks are dropped, because behind the same button there could be another item by now.
- **Privacy:** the screen is stored in this browser, where everyone who uses it can see it. Text typed into fields is left out. Screens of server features are never stored while somebody is signed in. Harpy cannot know that for a background feature, so do not turn this on for one with private data.
- **What it cannot do:** it does not help on the first visit, and a long screen is stored only up to 3,000 nodes.

## Keeping hidden content

`<Show>` removes hidden content from the page, which saves memory. With `keepAlive`, the content comes back as it was:

```tsx
<Show when={tab.is("orders")} keepAlive><Orders /></Show>
```

- **What is kept:** every `createState` in it, scroll positions, and what a person typed or chose. A newer value from your code wins over typed text.
- **What is not:** the focus, effects (they end and start again), and what a `@harpy/ui` component remembers by itself. Control those with a state.
- The content must create its states in the same order each time, so do not call `createState` in an `if`.
- `keepAlive` is about elements inside the `<Show>`. The scroll position of the whole page is not restored.

## Error boundaries

An `<ErrorBoundary>` shows a fallback when its content fails, and the rest of the page keeps working:

```tsx
<ErrorBoundary fallback={(error, retry) => <p>No chart today. <button onClick={retry}>Try again</button></p>}>
  <Chart />
</ErrorBoundary>
```

- It works the same wherever the feature runs, and also in a first visit that is drawn on the server.
- **What it catches:** errors while the content is created and in every later update, including its attributes, lists and effects. `fallback` can also be plain content.
- **What it does not:** errors in event handlers, which leave the screen as it is, and errors in actions, which the sender gets as the outcome.
- `retry` creates the content anew, so its `createState` values start over. The feature's own state stays.
- The error is still reported, on the server through `onError` of `serveApp`.
- A fallback that fails goes to the next `<ErrorBoundary>` around it.
- **A feature that cannot start**, because its state does not load or its view fails outside of any `<ErrorBoundary>`, leaves its element empty with the attribute `data-harpy-failed`. Say something there with `[data-harpy-failed]::after { content: "Please try again later" }`. Opening the page again tries again.
- In a feature on the server, `error.message` can hold something private. Show a text of your own there.
