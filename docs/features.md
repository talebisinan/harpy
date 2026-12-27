# Features

## Live values in JSX

A function call in JSX stays up to date: `{count() + 1}` changes on the page whenever `count` does. These pages call such a value **live**.

- **Your own components** get a plain value from `item={item()}`. Pass the live value itself, `item={item}`, if it should stay live.
- `serveApp` compiles this. With your own bundler, add the plugin `liveExpressions` from `@harpy/bun`. It also prepares elements, which makes new rows cheaper, and its output does not pass a type check. Without it, write a function: `{() => count() + 1}`.

## What a feature is

A feature has a state, the actions that change it, and a view. To run an action, you send a **message** with its name and its data. Put each one in a file ending in `.feature.tsx`, and describe it step by step:

```tsx
export const Basket = defineFeature("basket")
  .state([] as readonly Item[])
  .action("clear", "Remove every item", () => [])
  .action("addItem", { description: "Add an item", inputSchema: Item }, (items, item) => [...items, item])
  .after("addItem", item => saveItem(item))
  .render(({ state, send }) => (
    <button onClick={() => send("addItem", { id: "tea", name: "Tea" })}>{state().length} items</button>
  ));
```

| Step | What it says |
| --- | --- |
| `.route(path)` | [The pages it belongs to](pages-and-links.md), such as `/tasks/:id` |
| `.title(text)` | The title of the page while the feature shows |
| `.describe(text)` | What the feature is for, for AI agents |
| `.authorize(user => ...)` | [Who may use it](sign-in.md) |
| `.state(value)` | The state at the start |
| `.schema(Item)` | Instead of `state`: the feature is [a list of such items](lists.md#editable-lists) |
| `.follow(name, feature)` | [Another feature whose state its views show too](#following-another-feature) |
| `.read(state => ...)` | [What agents may see](agents.md) |
| `.validate(state => ...)` | A rule for the state, checked after every change |
| `.action(name, about, change)` | A message, and the new state it leads to |
| `.after(name, run)` | What else happens after that message, such as writing to a database |
| `.render(({ state, send, params, url, navigate }) => ...)` | How it looks |

The order matters, because TypeScript takes the types from the steps before: first the state, then the actions, then `render`.

State changes only through messages. The function in `action` returns new state and does nothing else. If the message has no payload, a text that describes it is enough. Otherwise `inputSchema` takes a Zod, Valibot or ArkType schema. Leave the function out if a message changes no state, and say what it does with `after`. View-only state, such as a half-typed text, belongs in `render` with `createState`.

`send` returns a promise with the outcome, which never rejects:

```tsx
const outcome = await send(Basket, "addItem", item);
if (outcome.status === "refused") showProblem(outcome.reason);
```

A message is refused if it does not fit its schema, or if a function in `action`, `validate` or `after` throws `new Refused("reason")`. Check rules in the first two where you can, because nothing has changed yet at that point. `after` may be asynchronous, and the outcome waits for it.

## Forms

A form sends all its fields as one message. Give each field the name it has in the schema:

```tsx
const errors = createState<Readonly<Record<string, string>>>({});

<form
  onSubmit={async ({ formData }) => {
    const outcome = await send(Accounts, "create", formData);
    errors.set(outcome.status === "refused" ? (outcome.fieldErrors ?? {}) : {});
  }}
>
  <input name="email" type="email" required />
  <p role="alert">{errors().email}</p>
  <button>Create account</button>
</form>
```

- A form with `onSubmit` never leaves the page. The browser's own checks, such as `required`, still run first.
- `fieldErrors` comes from the schema. A rule of your own can add some: `new Refused("Taken", { fieldErrors: { email: "Taken" } })`.
- Form values are text, so let the schema convert them, for example with `z.coerce.number()`. Several fields with one name give a list. Files are left out.
- To empty a field afterwards, control it with `value` and a state.

## Following another feature

A view can show the state of another feature too. Say which feature, and the name that `render` finds its state under:

```tsx
export const Menu = defineFeature("menu")
  .follow("books", Books)
  .render(({ books }) => <p>{books().length} books</p>);
```

`books` is live, like the feature's own `state`, and `title` gets it too. So one feature can hold the data that several views need, such as a menu on every page and the page of a single item.

- **It can only be read.** The state changes through the messages of the feature that it belongs to: `send(Books, "add", book)`.
- **Following starts a feature** that nothing has used yet. The view shows once every state is there, and stops following when it goes away. Pointing at a link loads what its page follows.
- **In the browser, any feature can follow any other**, whether they run in the background, on the page, or one here and one there. From one place to another, every change sends the whole state. So it has to be plain data, and a very large one is better shown by its own feature.
- **On the server, a feature follows others that are there**, also in the page that the server draws on [the first visit](loading-and-errors.md#server-rendered-first-page). A `runOn.both` feature follows other `runOn.both` features. If the person may not use one of them, the view stays empty, with the attribute `data-harpy-forbidden`.
- **Not across the network:** the state of a `runOn.server` feature stays on the server, so a feature in the browser cannot follow it, and the server knows no state of the browser. The view then stays empty, with `data-harpy-failed`, and the error names both features.
- **A [long list](lists.md#loading-a-page-at-a-time)** can be followed on the server, and is asked like `state` there: `orders({ search: "tea" })`.
- **Say `follow` before the steps that use it**, and define a feature above the one that follows it. So two features cannot follow each other.
- [`batch`](where-features-run.md#several-features-in-one-frame) does not wait for views that only follow a feature.

`bun run example:routes` shows the page of one book following the list of all.

## Preventing default behavior

A handler may run in a worker or on the server, so it can't call `preventDefault()` in time. Use an attribute instead:

```tsx
<a href="/orders" preventdefault:click onClick={() => send("open", "orders")}>Orders</a>
<div preventdefault:dragover onDrop={() => send("drop")}>Drop here</div>
<textarea preventdefault:keydown="Enter" onKeyDown={sendOnEnter} />
```

- It works without a handler too, and can be live: `preventdefault:click={isDraft}`.
- For key events, name the keys, separated by spaces. Only the key on its own counts, so Shift and Enter still starts a new line.
- `isComposing` is true while somebody puts a word together, as in Chinese, Japanese or Korean. An Enter then only confirms the word. Harpy never writes into a field in the middle of that.
- A field keeps the focus when its row in a `<For>` moves.
