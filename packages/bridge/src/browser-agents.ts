import type { AgentGuide } from "@harpy/protocol";
import { toolsFor, type AgentAccess, type AgentTool } from "./agent-tools.ts";

/** The part of WebMCP used here. See https://developer.chrome.com/docs/ai/webmcp/imperative-api. */
interface ModelContext {
  registerTool(
    tool: {
      name: string;
      description: string;
      inputSchema: object;
      annotations: { readOnlyHint: boolean; untrustedContentHint: boolean };
      execute(input: unknown): Promise<unknown>;
    },
    options: { signal: AbortSignal },
  ): Promise<void>;
}

/** What the page offers an agent for one feature. */
export interface PageAccess extends AgentAccess {
  /** Undefined if the connection was lost before an answer came. */
  describe(): Promise<AgentGuide | undefined>;
}

const contextOf = () => (document as { modelContext?: ModelContext }).modelContext;

/** Offers one tool until `signal` ends it. */
export function offerTool(tool: AgentTool, signal: AbortSignal): void {
  contextOf()?.registerTool(toWebMcp(tool), { signal }).catch(reportError);
}

/** Offers the features on the page as tools to an agent in the browser, for as long as they are shown. */
export class BrowserAgents {
  readonly #context: ModelContext | undefined = contextOf();
  readonly #offers = new Map<string, { mounts: number; readonly end: AbortController }>();

  /** Returns a function that ends the offer. A feature shown twice is offered once. */
  offer(feature: string, access: PageAccess): () => void {
    if (this.#context === undefined) return () => {};
    let offer = this.#offers.get(feature);
    if (offer === undefined) {
      offer = { mounts: 0, end: new AbortController() };
      this.#offers.set(feature, offer);
      this.#register(this.#context, feature, access, offer.end.signal).catch(reportError);
    }
    const { end } = offer;
    offer.mounts++;
    return () => {
      if (--offer.mounts > 0) return;
      this.#offers.delete(feature);
      end.abort();
    };
  }

  async #register(context: ModelContext, feature: string, access: PageAccess, signal: AbortSignal): Promise<void> {
    let guide: AgentGuide | undefined;
    while (guide === undefined && !signal.aborted) guide = await access.describe();
    if (guide === undefined || signal.aborted) return;
    await Promise.all(toolsFor(feature, guide, access).map(tool => context.registerTool(toWebMcp(tool), { signal })));
  }
}

function toWebMcp({ name, description, input, readOnly, call }: AgentTool): Parameters<ModelContext["registerTool"]>[0] {
  return {
    name,
    description,
    inputSchema: input,
    // The state can hold text written by anyone, which the agent must not take for instructions.
    annotations: { readOnlyHint: readOnly, untrustedContentHint: true },
    execute: async input => (await call(input)).json,
  };
}
