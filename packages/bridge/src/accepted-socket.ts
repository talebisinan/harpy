import type { User } from "@harpy/protocol";
import type { FeatureTools } from "./feature-connection.ts";
import type { Messages, Send } from "./feature.ts";
import { Incoming, type ConnectionHandlers, type HandledBy } from "./incoming.ts";
import { isYes } from "./messages.ts";
import type { RunningFeature } from "./running-feature.ts";
import { sendWithin } from "./send-within.ts";
import { settle } from "./settle.ts";
import { encode, type Encoded, type Sendable } from "./web-socket.ts";

/** The WebSocket of a program that connected to a feature. */
export interface AcceptedSocket {
  /** The address the program used. Its query can say more, such as `/team?name=Ada`. */
  readonly url: URL;
  /** Who the program works for, as `authenticate` says. */
  readonly user: User | null;
  send(data: Sendable): void;
  close(): void;
}

/** What the steps after `acceptWebSocket` can use as well. */
export interface WithSockets {
  /** The programs that are connected right now. */
  readonly sockets: ReadonlySet<AcceptedSocket>;
}

export interface AcceptTools<S, M extends Messages> extends FeatureTools<S, M>, WithSockets {
  /** The program that this is about. In `onClose`, it is not one of the `sockets` any more. */
  readonly socket: AcceptedSocket;
}

export interface AcceptHandlers<T, Tools> extends ConnectionHandlers<T, Tools> {
  /** Which programs may connect, out of those whose user may use the feature. Without it, all of them. */
  authorize?(user: User | null): boolean;
}

/** Everything about the connections of programs, or only what to do with their messages. */
export type AcceptedBy<T, Tools> = Extract<HandledBy<T, Tools>, Function> | AcceptHandlers<T, Tools>;

/** Where programs connect to a feature, and what to do then. */
export interface Acceptance {
  readonly path: string;
  readonly handledBy: AcceptedBy<any, AcceptTools<any, any>>;
}

export function mayConnect({ handledBy }: Acceptance, user: User | null): boolean {
  return typeof handledBy === "function" || handledBy.authorize === undefined || isYes(handledBy.authorize(user));
}

/** The far end, whatever carries it. */
export interface Line {
  send(data: Encoded): void;
  close(): void;
}

export interface Visit {
  readonly url: URL;
  readonly user: () => User | null;
  readonly line: Line;
  /** Sends with the rights of the program, and of nobody else. */
  readonly send: Send;
  readonly report: (error: unknown) => void;
}

/** What the owner of the line passes on. */
export interface Accepted {
  receive(data: unknown): void;
  /** The program is gone, or was sent away. */
  closed(): void;
}

/** Connects a program with a running feature, which stays in memory until the program is gone. */
export function acceptSocket(feature: RunningFeature, { url, user, line, send, report }: Visit): Accepted {
  const endUse = feature.use();
  const incoming = new Incoming<AcceptTools<any, any>>(feature.parts.accepts!.handledBy, report);
  let isOver = false;
  const end = (): boolean => {
    if (isOver) return false;
    isOver = true;
    feature.sockets.delete(socket);
    endUse();
    return true;
  };
  const socket: AcceptedSocket = {
    url,
    get user() {
      return user();
    },
    send(data) {
      // It can be gone by the time an answer is ready, which is no mistake of the app.
      if (!isOver) line.send(encode(data));
    },
    close() {
      if (end()) line.close();
    },
  };
  const tools: AcceptTools<any, any> = {
    socket,
    sockets: feature.sockets,
    state: feature.liveState(),
    send: sendWithin(feature, ((...args: Parameters<Send>) => settle(feature.name, report, () => send(...args))) as Send),
  };
  feature.sockets.add(socket);
  incoming.opened(tools);
  return {
    receive(data) {
      if (!isOver) incoming.receive(data, tools);
    },
    closed() {
      if (end()) incoming.closed(tools);
    },
  };
}
