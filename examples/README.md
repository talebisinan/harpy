# Examples

Each is a small app. The first ones are the easiest to read.

| Example | What it shows | Command |
| --- | --- | --- |
| [`basics`](basics) | Components, state and a keyed list, without any feature | Used by `places` |
| [`tasks`](tasks) | A feature split into schema, SQL, views and actions | `bun examples/tasks/serve.ts` |
| [`places`](places) | The same list in a Web Worker, on the main thread and on the server | `bun run example` |
| [`routes`](routes) | Pages, links, a search in the address, and one feature that follows another | `bun run example:routes` |
| [`accounts`](accounts) | Sign-in, private state and permissions | `bun run example:accounts` |
| [`orders`](orders) | A million orders, loaded a page at a time | `bun run example:orders` |
| [`live`](live) | A feature that receives data over a WebSocket | `bun run example:live` |
| [`programs`](programs) | Other programs that connect to a feature | `bun run example:programs` |
| [`agents`](agents) | AI agents that use the app through MCP and WebMCP | `bun run example:agents` |
| [`ui`](ui) | The UI components with two styles, written to a single HTML file | `bun run example:ui` |

Run the commands in the root of the repository, after `bun install`. All but `ui` start a server and print its address.

[Structuring an app](../docs/structure.md) explains why the files are split the way they are.
