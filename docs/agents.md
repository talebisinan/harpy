# AI agents

AI agents can use an app through the same actions as people. Harpy offers each action as a tool, so you don't write tools separately:

```tsx
export const Basket = defineFeature("basket")
  .describe("The items this customer is about to order.")
  .state([] as readonly Item[])
  .read(items => items) // what agents may see
  .action("addItem", { description: "Add an item", inputSchema: Item }, addOnce)
  .action("order", { description: "Order everything in the basket", agents: "askFirst" })
  .after("order", placeOrder)
  .action("empty", { description: "Throw everything away", agents: "never" }, () => []);
```

- **An agent in the browser** gets every feature on the page as [WebMCP](https://developer.chrome.com/docs/ai/webmcp) tools, such as `basket_addItem` and `read_basket`.
- **An agent without a browser** connects to `/mcp` and gets the server features. It shares their state with everyone else.
- **`agents: "askFirst"`** shows the person a dialog each time. An agent on `/mcp` asks the people who have the feature open. Without a clear yes within 50 seconds, nothing happens. Style the dialog with the class `harpy-approval`.
- **`after("order", (payload, { sender }) => ...)`** learns who is behind a message, also when one feature passes it on to another. Agents choose their own name, so treat it as a label.

Schemas need a JSON Schema form. Zod 4.2 and ArkType include one. Wrap Valibot schemas in `toStandardJsonSchema` from `@valibot/to-json-schema`. Harpy warns about a message it cannot describe and leaves it out.

An agent that controls the whole browser can also press the buttons in the dialog. Do not rely on `askFirst` against an agent you do not trust.

## A full example

`examples/agents` is a basket in the browser and a list of orders on the server. `bun run example:agents` runs it (`serve.ts`) at <http://localhost:3000>, in a checkout of Harpy. Because orders run on the server, an agent can use them both ways. This is the part of `orders.feature.tsx` that the agent sees:

```tsx
export const Orders = runOn.server(
  defineFeature("orders")
    .describe("Every order that was placed and not cancelled.")
    .read(() => orders())
    .action("place", { description: "Place an order for the named items", inputSchema: NewOrder })
    .after("place", ({ names }, { sender }) => {
      db.run("INSERT INTO placed_order (items, placed_by) VALUES (?, ?)", [names.join(", "), nameOf(sender)]);
      orders.set(loadOrders());
    })
    .action("cancel", { description: "Cancel an order", inputSchema: OrderId, agents: "askFirst" })
    .after("cancel", ({ id }) => remove(id))
    .action("refund", { description: "Refund an order", inputSchema: OrderId, agents: "never" })
    .after("refund", ({ id }) => remove(id))
    // ...the view
);
```

It gives agents the tools `read_orders`, `orders_place` and `orders_cancel`, but no tool to refund.

### In the browser, over WebMCP

WebMCP is new, and only Chrome has it. Close Chrome, then start it with `--enable-features=WebMCPTesting,WebMCP`. Open the example, and do in the console what an agent does:

```js
const tools = await document.modelContext.getTools();
const use = (name, input) => document.modelContext.executeTool(tools.find(tool => tool.name === name), input);

tools.map(tool => tool.name); // basket_addItem, basket_clear, basket_order, orders_cancel, orders_place, read_basket, read_orders
await use("orders_place", { names: ["Tea"] }); // {"status":"done","state":[...]}
const [first] = JSON.parse(await use("read_orders", {}));
await use("orders_cancel", { id: first.id }); // a dialog asks you first
```

The new order shows on the page as "Tea, by Browser agent", until you allow the cancel.

### Without a browser, over /mcp

Keep the example open in a browser, and run the agent in a second terminal:

```sh
bun examples/agents/agent.ts
```

[`agent.ts`](../examples/agents/agent.ts) connects with the MCP client library, places an order and then tries to cancel it:

```ts
const agent = new Client({ name: "Stilgar", version: "1.0.0" });
await agent.connect(new StreamableHTTPClientTransport(new URL("/mcp", "http://localhost:3000")));

const { content } = await agent.callTool({ name: "orders_place", arguments: { names: ["Coffee"] } });
```

The page shows "Coffee, by Stilgar" and a dialog. Press "Allow", and the agent prints:

```text
Tools: orders_cancel, orders_place, read_orders
orders_place: done
orders_cancel: done 
```

With no page open, the cancel is `refused No person was there to allow this`. `/mcp` refuses requests from websites.
