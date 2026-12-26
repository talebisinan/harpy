import type { AgentGuide, GuidedMessage, NamedMessage, Outcome } from "@harpy/protocol";

/** Reaches one feature on behalf of an agent. */
export interface AgentAccess {
  /** What the agent may see, as JSON. `input` says which part of a long list. */
  read(input?: unknown): Promise<string>;
  send(message: NamedMessage): Promise<Outcome>;
}

/** A tool as agents know it, in the browser and over MCP alike. */
export interface AgentTool {
  readonly name: string;
  readonly description: string;
  /** A JSON Schema that always describes an object. */
  readonly input: Readonly<Record<string, unknown>>;
  readonly readOnly: boolean;
  /** Returns the answer for the agent, as JSON. */
  call(input: unknown): Promise<ToolAnswer>;
}

export interface ToolAnswer {
  readonly ok: boolean;
  readonly json: string;
}

/** Turns every message an agent may send into a tool, plus one to look at the state. */
export function toolsFor(feature: string, guide: AgentGuide, access: AgentAccess): AgentTool[] {
  const { reading } = guide;
  // A page of a long list would say little about what a message changed.
  const showsState = reading !== null && reading.input === null;
  const tools = guide.messages.map(message => sendTool(feature, message, showsState, access));
  if (reading === null) return tools;
  const read: AgentTool = {
    name: toolName("read", feature),
    description: `${reading.input === null ? `Read the current state of "${feature}"` : `Read some of the items in "${feature}", and how many there are in all`}.${guide.description === undefined ? "" : ` ${guide.description}`}`,
    input: reading.input ?? { type: "object", properties: {} },
    readOnly: true,
    call: async input => ({ ok: true, json: await access.read(reading.input === null ? undefined : input) }),
  };
  return [read, ...tools];
}

function sendTool(feature: string, message: GuidedMessage, showsState: boolean, access: AgentAccess): AgentTool {
  const { name, payload, asksFirst } = message;
  // Tools take objects only, so any other payload travels inside one.
  const isObject = payload === null || payload["type"] === "object";
  return {
    name: toolName(feature, name),
    description: asksFirst ? `${message.description}. A person has to allow this each time.` : message.description,
    input: payload === null
      ? { type: "object", properties: {} }
      : isObject ? payload : { type: "object", properties: { payload }, required: ["payload"] },
    readOnly: false,
    async call(input) {
      const sent = payload === null ? undefined : isObject ? input : (input as { payload?: unknown }).payload;
      const outcome = await access.send({ name, payload: sent });
      const ok = outcome.status === "done";
      const { status, reason, fieldErrors } = { reason: undefined, fieldErrors: undefined, ...outcome };
      // The new state spares the agent a second call.
      const state = ok && showsState ? JSON.parse(await access.read()) : undefined;
      return { ok, json: JSON.stringify({ status, reason, fieldErrors, state }) };
    },
  };
}

function toolName(...parts: readonly string[]): string {
  return parts.join("_").replace(/[^\w-]/g, "-");
}
