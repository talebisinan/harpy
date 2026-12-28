# Showcase

- [Try a feature](#try-a-feature) on this page
- [UI components](components.html): every component of `@harpy/ui`, with its code and a theme editor
- [AI agents](#ai-agents): the same actions over WebMCP and `/mcp`
- [On a server](#on-a-server): `runOn.server`, `serveApp` and Moradon

## Try a feature

This is a Harpy feature. It runs in a Web Worker in your browser and needs no server. Fill the silo until it refuses a load.

<!-- demo -->

<!-- include site/demo/spice.feature.tsx -->

An agent in a browser with [WebMCP](https://developer.chrome.com/docs/ai/webmcp) gets the tools `spice_harvest`, `spice_ship` and `read_spice` on this page. Before it can ship, a dialog asks you.

## AI agents

Agents use the same actions as people. [`examples/agents`](../examples/agents) has a list of orders, and these are its actions:

<!-- include examples/agents/orders.feature.tsx -->

| Way in | For | Needs a running server |
| --- | --- | --- |
| WebMCP | An agent in the browser | Only for server features. The orders are one, so start the example. The silo above needs none |
| `/mcp` | An agent without a browser | Always |

Start the example with `bun run example:agents`, in a checkout of Harpy.

### Over WebMCP

Type this in the console of Chrome, on the page of the running example. [The guide](../docs/agents.md#in-the-browser-over-webmcp) says how to start Chrome with WebMCP.

<!-- include docs/agents.md#in-the-browser-over-webmcp -->

### Over /mcp

This agent places an order and then tries to cancel it, with the same `orders_place` and `orders_cancel`:

<!-- include examples/agents/agent.ts -->

[AI agents](../docs/agents.md) has the details.

## On a server

`runOn.server` keeps one state on the server, which every open page shares:

<!-- include README.md#example -->

`serveApp` serves an app's pages and runs its server features:

<!-- include examples/places/serve.ts -->

The counter is the example of the [start page](../README.md#example). It needs a running server, so it is not live on this page.

### Moradon

[Moradon](https://talebisinan.github.io/moradon/) is a TypeScript web framework for Bun, with validation, a typed client, SQL, user accounts, background jobs and WebSockets ([source](https://github.com/talebisinan/moradon)). It is a project of its own, and Harpy doesn't need it.

Moradon can serve a Harpy app whose features all run in the browser, with Harpy's `handleRequests`. Add Moradon to the app with `bun add git+https://github.com/talebisinan/moradon.git`, and save this as `serve.ts` in the app's folder:

```ts
import { handleRequests } from "@harpy/bun";
import { App, Reply, serve } from "moradon";

const harpy = await handleRequests({ directory: import.meta.dir });

const app = new App()
  .get("/api/orders", c => c.json([{ id: 1, item: "Stillsuit" }]))
  // Harpy answers everything else. Moradon keeps its `Request` to itself, so Harpy gets one for the same path.
  .get("/*", async c => {
    const request = new Request(`http://localhost${c.req.path}`, { headers: c.req.headers });
    const { status, body, headers } = await harpy.fetch(request);
    return new Reply(status, body, undefined, headers);
  });

await serve(app, { port: 3000 });
```

The app's features get the data of routes such as `/api/orders` with `fetch`.

Server features, such as the counter above, still need `serveApp`, and `handleRequests` refuses an app that has any. See [In a server of your own](../docs/apps.md#in-a-server-of-your-own).
