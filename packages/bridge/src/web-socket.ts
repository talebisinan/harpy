import { Incoming, type HandledBy } from "./incoming.ts";
import { LiveConnection, type Address, type Connected } from "./live-connection.ts";

/** What `send` accepts: anything that JSON can describe, or text and bytes, which are sent as they are. */
export type Sendable = string | number | boolean | null | object;

/** What goes over the network. */
export type Encoded = string | Uint8Array<ArrayBuffer> | ArrayBuffer;

export interface OpenWebSocket extends Connected {
  /** While the connection is not open, messages wait for it. */
  send(data: Sendable): void;
}

/** Enough for what people do in a short interruption. After that, the oldest ones are of no use any more. */
const MAX_WAITING = 1000;

/**
 * Opens a WebSocket and calls back for every message. A lost connection comes back by itself.
 * In a view, it closes when the view is gone.
 */
export function openWebSocket<T = any>(address: Address, handledBy: HandledBy<T, OpenWebSocket>): OpenWebSocket {
  return connectWebSocket(address, handledBy, socket => socket);
}

/** Like `openWebSocket`, with `toolsFor` to decide what the handlers get as their last argument. */
export function connectWebSocket<Tools>(
  address: Address,
  handledBy: HandledBy<any, Tools>,
  toolsFor: (socket: OpenWebSocket) => Tools,
  report: (error: unknown) => void = reportError,
): OpenWebSocket {
  const incoming = new Incoming(handledBy, report);
  let current: WebSocket | null = null;
  let waiting: (Encoded | Blob)[] = [];
  const connection = new LiveConnection({
    address,
    report,
    attempt(url, { opened, lost }) {
      url.protocol = url.protocol.replace("http", "ws");
      const socket = new WebSocket(url);
      socket.binaryType = "arraybuffer";
      socket.onopen = () => {
        current = socket;
        const unsent = waiting;
        waiting = [];
        for (const data of unsent) socket.send(data);
        opened();
      };
      socket.onmessage = ({ data }) => incoming.receive(data, tools);
      socket.onclose = () => {
        current = null;
        lost();
      };
      return () => {
        current = null;
        // What is still on its way was not asked for any more.
        socket.onmessage = null;
        socket.close();
      };
    },
    onOpen: () => incoming.opened(tools),
    onClose: () => incoming.closed(tools),
  });
  const socket: OpenWebSocket = {
    status: connection.status,
    close: () => connection.close(),
    send(data) {
      const message = data instanceof Blob ? data : encode(data);
      if (current !== null) return current.send(message);
      if (connection.status() === "closed") throw new Error("This WebSocket is closed");
      if (waiting.push(message) > MAX_WAITING) waiting.shift();
    },
  };
  const tools = toolsFor(socket);
  return socket;
}

export function encode(data: Sendable): Encoded {
  if (typeof data === "string" || data instanceof ArrayBuffer || ArrayBuffer.isView(data)) return data as Encoded;
  return JSON.stringify(data);
}
