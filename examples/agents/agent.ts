/** An AI agent without a browser. Start the app, then run: bun examples/agents/agent.ts [address of the app] */
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const agent = new Client({ name: "Stilgar", version: "1.0.0" });
await agent.connect(new StreamableHTTPClientTransport(new URL("/mcp", process.argv[2] ?? "http://localhost:3000")));

const { tools } = await agent.listTools();
console.log("Tools:", tools.map(({ name }) => name).sort().join(", "));

async function use(name: string, input: Record<string, unknown> = {}) {
  const { content } = await agent.callTool({ name, arguments: input });
  return JSON.parse((content as { text: string }[])[0]!.text);
}

const placed = await use("orders_place", { names: ["Coffee"] });
console.log("orders_place:", placed.status);

// A person has to allow this in a page that shows the orders.
const { id } = placed.state.at(-1);
const cancelled = await use("orders_cancel", { id });
console.log("orders_cancel:", cancelled.status, cancelled.reason ?? "");

await agent.close();
