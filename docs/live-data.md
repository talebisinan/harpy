# Live data

A feature can receive data from another server over a WebSocket. Your callback runs for every message:

```tsx
export const Team = defineFeature("team")
  .state([] as readonly Task[])
  .action("add", { description: "Add a task", inputSchema: Task }, (tasks, task) => [...tasks, task])
  .webSocket("wss://example.com/live", (task, { send }) => send("add", task))
  .render(({ state }) => <TaskList tasks={state} />);
```

For server-sent events, write `.eventSource("https://example.com/events", ...)` instead. The rest is the same.

In a view or in `main.ts`, open one yourself. In `main.ts` or a `runOn.page` feature, the callback can use the whole page:

```ts
const socket = openWebSocket("wss://example.com/live", task => {
  document.title = `New: ${task.title}`;
});
socket.send({ hello: "team" });
```

- **It stays connected.** A lost connection comes back by itself, after a quarter of a second at first and at most five seconds later on. What you `send` meanwhile waits, up to 1,000 messages. Messages that were on their way when the connection broke are lost.
- **JSON arrives as values**, and any other text as it is. `send` turns values into JSON the same way.
- **More than messages:** instead of a function, give `{ schema, onOpen, onMessage, onClose }`. With a `schema`, the data has a type, and data that does not fit is reported and dropped.
- **Catch up in `onOpen`.** It also runs after every break. Harpy cannot know what the other side sent in between.
- **Answering:** steps after `.webSocket` get the `socket`, such as `.after("ask", (text, { socket }) => socket.send(text))`. A feature has one WebSocket, and as many event sources as you like.
- **Fresh tokens:** the address can be a function, which may be asynchronous. It is asked before every attempt. In a server feature with a state for each user, it gets the `user`.
- **In a view**, `socket.status()` is live: "connecting", "open" or "closed". The connection closes with the view, or when you call `close()`.
- **Event sources** pass on events of every name. The name is in `type`: `(data, { type, send }) => ...`. After a break they continue after the last event, unless a browser listens to another origin.

Where the feature runs decides who connects:

| Place | Connections |
| --- | --- |
| *(nothing)*, `runOn.page` | One for each open page |
| `runOn.server`, `runOn.both` | One on the server for everybody, or one for each user with a state of their own. The address and its secrets never reach the browser |

A connection opens when its feature is first used, or when somebody points at a link to it, and stays open when the feature is hidden. If several servers share a database, each of them connects, so every message arrives once per server. Make adding it twice harmless.

What a feature's connection sends counts as the feature's own: `authorize` and `askFirst` do not hold it back, and `sender.kind` is "feature". Pages do not need any of this to follow a server feature. They always do.

`bun run example:live` shows a repair team at work.

## Letting other programs connect

Other programs, such as AI agents that run on their own, can open a WebSocket to a feature on your server. Any language and any WebSocket library will do:

```tsx
export const Team = runOn.server(
  defineFeature("team")
    .state([] as readonly Task[])
    .action("show", { description: "Show a task", inputSchema: Task, authorize: isTeam }, showTask)
    .action("ask", { description: "Give the team a task", inputSchema: z.string() })
    .acceptWebSocket("/team", { authorize: isTeam, onMessage: (task, { send }) => send("show", task) })
    .after("ask", (title, { sockets }) => sockets.forEach(socket => socket.send({ title })))
    .render(/* ... */),
);
```

```ts
new WebSocket("wss://example.com/team", { headers: { authorization: "Bearer ..." } });
```

- **The callback** works as with `.webSocket`: a function, or `{ schema, onOpen, onMessage, onClose }`, JSON as values, and `socket` to answer. `socket.url` and `socket.user` say who is there.
- **`sockets`** are all programs that are connected, for the steps after `.acceptWebSocket`. With a state for each user, they are the programs of that user. The callbacks get them too, so `sockets.size` in `onOpen` and `onClose` says whether anybody is there. To show that on the page, send it: `onClose: ({ sockets, send }) => send("setConnected", sockets.size > 0)`.
- **Hearing back:** `async (task, { send, socket }) => socket.send(await send("show", task))` tells the program what became of its message.
- **Who gets in:** `authenticate` finds the user of a program, for example by its `Authorization` header, and the feature's `authorize` decides as for people. In a feature that everybody may see, add an `authorize` next to the callbacks, as above: it says which programs may connect, so `sockets` has no others. Without `authenticate`, every program that can reach the server gets in. Other websites never do. A program that loses its right is sent away within a minute, with the code 1008.
- **What it may do:** a program counts as an agent of its user, because Harpy cannot know what is behind it. So `authorize`, `askFirst` and `never` hold for everything that your callback sends for it. That differs from `.webSocket`, where your app chose the other side itself.
- **Coming back** is up to the program. It has to connect again after a restart of the server, and during development after every change of server code.
- **Several servers:** `sockets` has only the programs that are connected to the same server.

Only `runOn.server` and `runOn.both` can accept programs. `bun run example:programs` shows it.
