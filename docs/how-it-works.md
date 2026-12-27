# How Harpy works

This follows a click until the page shows the result.

```text
click → event → handler → send(message) → change(state) → new state → patches → DOM
        └─ page ┘ └──────────── where the feature runs ───────────────────┘ └ page ┘
```

A [feature runs](where-features-run.md) in a background worker (the default), in the page or on the server. Its view runs there too. Only the page touches the DOM, so the two sides talk in plain messages: through `postMessage` with a worker, a WebSocket with the server, and direct calls in the page.

## The UI layer

**From JSX to the page** (`packages/jsx`, `packages/dom`)

1. A component runs once. The renderer never touches the DOM. It writes **patches**, such as "copy this template", "set this text" or "set this attribute". The fixed shape of an element is sent once as a template and copied from then on. A build also writes these fixed parts only once in the code, so that each copy is just the list of its values (`packages/bun/src/prepared-jsx.ts`). Elements with spread props or `key` stay ordinary JSX, and so does the server code of a `--compile` build.
2. Each live part, such as `{count()}`, becomes an effect of its own. `serveApp` compiles these calls into functions so that they can run again (`packages/bun/src/live-expressions.ts`).
3. In the page, `DomApplier` (`packages/dom/src/applier.ts`) applies the patches. It touches only the nodes that they name.

**From a click to the handler**

1. The page listens for common events, such as `click`, `input` and `submit`, once on the container of the feature. Other events get a listener on their element.
2. `DomApplier` gives the event a number, takes a copy of what a handler may read (such as the value of a field), and sends it on. A form submit never leaves the page.
3. Where the feature runs, `FeatureHost` (`packages/bridge/src/host.ts`) finds the handler of that element and calls it. The handler usually calls `send`.
4. If the answer takes more than 200 ms, the container gets the attribute `data-harpy-waiting`.

**Back to the view**

1. Effects that read the changed state run again and write patches. All patches of one update travel as one batch.
2. The page applies the batch. It says which event it has seen, so an older answer does not overwrite what you have typed since.

## The data layer

**A message** has a name and a payload. `send("harvest", { tons: 10 })` reaches `RunningFeature` (`packages/bridge/src/running-feature.ts`), through which every change of a state goes. People, [agents](agents.md) and other features all come this way.

1. **Checks.** The action must exist, the payload must fit `inputSchema`, and the sender must pass `authorize`. An agent may also need a person's yes.
2. **Change.** The function of `action` gets the old state and the payload, and returns the new state. Then `validate` checks it. If either throws `Refused`, nothing changes. Several messages sent together change the state all or none.
3. **State.** The new value goes into a reactive state (`packages/reactive`). That wakes the effects that read it, which is how the view updates.
4. **After.** `after` runs, for example to write to a database. The state has already changed by then, so a `Refused` here does not undo it.
5. **Outcome.** `send` resolves to `done`, `refused` or `failed`.

**Where the state lives**

| Feature | State |
| --- | --- |
| Without `runOn`, or `runOn.page` | In one browser tab |
| `runOn.server` | On the server, shared by everyone, or one for each user |
| `runOn.both` | On the server, which decides, with a copy in every browser |
| With a `repository` | In your database. A change is saved before the server shows it |

With `runOn.both`, the browser's copy checks the message and shows the change at once, then sends it to the server. The server runs the same steps and tells every copy what was applied. If it refuses, the copy takes the change back (`packages/bridge/src/browser-copy.ts`). A message that needs a person's yes is not shown before the server has it.
