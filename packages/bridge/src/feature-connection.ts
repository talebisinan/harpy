import type { Sender, User } from "@harpy/protocol";
import { connectEventSource, type EventSourceTools } from "./event-source.ts";
import type { Messages, Send, SendWithin, StateNow } from "./feature.ts";
import type { HandledBy } from "./incoming.ts";
import type { Address, Connected } from "./live-connection.ts";
import type { RunningFeature, Surroundings } from "./running-feature.ts";
import { settle } from "./settle.ts";
import { connectWebSocket, type OpenWebSocket } from "./web-socket.ts";

/* `serveApp` leaves this file out of apps whose features have no connections. */

/** Where a feature connects to. A function is asked before every attempt, with the user if each one has their own state. */
export type FeatureAddress = string | ((user: User | null) => string | Promise<string>);

export interface FeatureTools<S, M extends Messages> {
  /** The state as it is right now. It changes only through messages. In a long list, ask the repository instead. */
  readonly state: StateNow<S>;
  /** Sends one of the feature's own messages, or a message to another feature. */
  readonly send: SendWithin<M>;
}

/** What the steps after `webSocket` can use as well. */
export interface WithSocket {
  readonly socket: OpenWebSocket;
}

export type SocketTools<S, M extends Messages> = FeatureTools<S, M> & WithSocket;
export type EventTools<S, M extends Messages> = FeatureTools<S, M> & Pick<EventSourceTools, "type" | "lastEventId">;

/** What a running feature offers to its connections. */
interface FeatureSide extends FeatureTools<any, any> {
  /** Whose state it is. Null if everybody shares it. */
  readonly user: User | null;
  readonly report: (error: unknown) => void;
}

/** One step of a chain that connects the feature to something outside. */
export type FeatureConnection =
  | { readonly kind: "webSocket"; readonly open: (feature: FeatureSide) => OpenWebSocket }
  | { readonly kind: "eventSource"; readonly open: (feature: FeatureSide) => Connected };

export function webSocketOf(address: FeatureAddress, handledBy: HandledBy<any, any>): FeatureConnection {
  return {
    kind: "webSocket",
    open: ({ user, state, send, report }) =>
      connectWebSocket(addressFor(address, user), handledBy, socket => ({ state, send, socket }), report),
  };
}

export function eventSourceOf(address: FeatureAddress, handledBy: HandledBy<any, any>): FeatureConnection {
  return {
    kind: "eventSource",
    open: ({ user, state, send, report }) =>
      connectEventSource(addressFor(address, user), handledBy, ({ type, lastEventId }) => ({ state, send, type, lastEventId }), report),
  };
}

function addressFor(address: FeatureAddress, user: User | null): Address {
  return typeof address === "string" ? address : () => address(user);
}

/** The connections of a running feature. */
export interface OpenConnections {
  /** For everything that the feature does after a message. */
  readonly tools: Partial<WithSocket>;
  close(): void;
}

/** Opens what the chain of a feature asked for. Its messages come from the feature itself, so nobody's rights apply. */
export function openConnections(
  feature: RunningFeature,
  user: User | null,
  surroundings: Surroundings,
  report: (error: unknown) => void,
): OpenConnections {
  const { connections = [] } = feature.parts;
  const sender: Sender = { kind: "feature", name: feature.name, user };
  const sendToOther = surroundings.sendFor(sender);
  const send = (...args: [string, unknown?] | Parameters<Send>) =>
    settle(feature.name, report, () =>
      typeof args[0] === "string"
        ? feature.perform(sender, [{ name: args[0], payload: args[1] }], surroundings)
        : sendToOther(...(args as Parameters<Send>)));
  const side: FeatureSide = { user, report, state: feature.liveState(), send: send as SendWithin<any> };
  let tools: Partial<WithSocket> = {};
  const opened = connections.map(connection => {
    if (connection.kind === "eventSource") return connection.open(side);
    const socket = connection.open(side);
    tools = { socket };
    return socket;
  });
  return { tools, close: () => opened.forEach(connection => connection.close()) };
}
