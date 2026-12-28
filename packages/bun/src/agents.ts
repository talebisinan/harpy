import { AsyncLocalStorage } from "node:async_hooks";
import { readFor, toolsFor, type AgentTool, type FeatureStore, type User } from "@harpy/bridge/host";
import type { NamedMessage } from "@harpy/protocol";
import { createMcpHandler, fromJsonSchema, McpServer } from "@modelcontextprotocol/server";
import { AgentHost, type AskPeople } from "./agent-host.ts";

/** Offers the server features to agents over MCP, with the same tools that the browser offers for them. */
export function serveAgents(
  features: FeatureStore,
  askPeople: AskPeople,
  report: (error: unknown) => void,
) {
  const currentUser = new AsyncLocalStorage<User | null>();

  const handler = createMcpHandler(
    ({ requestInfo }) => {
      const user = currentUser.getStore() ?? null;
      const host = new AgentHost(features, user, request => askPeople(user, request), report);
      const mcp = new McpServer({ name: "harpy", version: "0.1.3" });
      const send = (feature: string) => (message: NamedMessage) =>
        host.deliver(feature, { kind: "agent", name: nameOf(mcp, requestInfo), user }, [message]);
      for (const feature of features.names) {
        if (!features.isAllowed(feature, user)) continue;
        const access = { read: async (input?: unknown) => readFor(await features.open(feature, user), input, report), send: send(feature) };
        for (const tool of toolsFor(feature, features.describe(feature, user), access)) register(mcp, tool);
      }
      return mcp;
    },
    { onerror: report },
  );
  return {
    async fetch(request: Request, user: User | null): Promise<Response> {
      const name = await introducedName(request.clone());
      const response = await currentUser.run(user, () => handler.fetch(request));
      if (name !== null && response.ok) response.headers.set(SESSION_HEADER, `${crypto.randomUUID()}.${encodeURIComponent(name)}`);
      return response;
    },
    close: () => handler.close(),
  };
}

/**
 * Since the 2026 version of MCP, agents give their name with every request.
 * Older ones give it once and then repeat a session id, so the id carries the name.
 */
const SESSION_HEADER = "mcp-session-id";
const MAX_NAME_LENGTH = 100;

async function introducedName(request: Request): Promise<string | null> {
  if (request.method !== "POST") return null;
  const body = await request.json().catch(() => null);
  const name: unknown = body?.method === "initialize" ? body.params?.clientInfo?.name : null;
  return typeof name === "string" ? name.slice(0, MAX_NAME_LENGTH).toWellFormed() : null;
}

/** Agents name themselves, so this is a label for people and not a proof. */
function nameOf(mcp: McpServer, request: Request | undefined): string {
  const session = request?.headers.get(SESSION_HEADER) ?? "";
  const name = mcp.server.getClientVersion()?.name ?? decodeName(session.slice(session.indexOf(".") + 1));
  return name.slice(0, MAX_NAME_LENGTH) || "Unnamed agent";
}

function decodeName(encoded: string): string {
  try {
    return decodeURIComponent(encoded);
  } catch {
    return "";
  }
}

function register(mcp: McpServer, { name, description, input, readOnly, call }: AgentTool): void {
  mcp.registerTool(
    name,
    { description, inputSchema: fromJsonSchema(input), annotations: { readOnlyHint: readOnly } },
    async (given: unknown) => {
      const { ok, json } = await call(given);
      return { content: [{ type: "text", text: json }], isError: !ok };
    },
  );
}
