import { EventStreamParser, type StreamEvent } from "./event-stream.ts";
import { Incoming, type HandledBy } from "./incoming.ts";
import { LiveConnection, type Address, type AttemptEvents, type Connected } from "./live-connection.ts";

export type OpenEventSource = Connected;

/** The last argument of each callback. */
export interface EventSourceTools extends OpenEventSource {
  /** The name of the event, "message" if the server gave it none. */
  readonly type: string;
  readonly lastEventId: string;
}

/**
 * Listens to server-sent events and calls back for each one, whatever its name. A lost connection
 * comes back by itself. In a view, it closes when the view is gone.
 */
export function openEventSource<T = any>(address: Address, handledBy: HandledBy<T, EventSourceTools>): OpenEventSource {
  return connectEventSource(address, handledBy, tools => tools);
}

/** Like `openEventSource`, with `toolsFor` to decide what the handlers get as their last argument. */
export function connectEventSource<Tools>(
  address: Address,
  handledBy: HandledBy<any, Tools>,
  toolsFor: (tools: EventSourceTools) => Tools,
  report: (error: unknown) => void = reportError,
): OpenEventSource {
  const incoming = new Incoming(handledBy, report);
  let lastEventId = "";
  const withEvent = (type: string) => toolsFor({ ...source, type, lastEventId });
  const connection = new LiveConnection({
    address,
    report,
    attempt(url, events) {
      const stopped = new AbortController();
      const parser = new EventStreamParser(event => {
        if (!stopped.signal.aborted) receive(event);
      }, lastEventId);
      void listen(url, parser, events, stopped.signal);
      return () => stopped.abort();
    },
    onOpen: () => incoming.opened(withEvent("open")),
    onClose: () => incoming.closed(withEvent("close")),
  });
  const source: OpenEventSource = { status: connection.status, close: () => connection.close() };
  const receive = (event: StreamEvent) => {
    lastEventId = event.lastEventId;
    incoming.receive(event.data, withEvent(event.type));
  };
  return source;
}

/**
 * Reads one response to its end. The browser's own `EventSource` is not used, because
 * it needs the name of every event in advance and does not exist on servers.
 */
async function listen(url: URL, parser: EventStreamParser, { opened, lost, ended }: AttemptEvents, signal: AbortSignal): Promise<void> {
  try {
    const response = await fetch(url, { headers: headersFor(url, parser.lastEventId), cache: "no-store", signal });
    if (!isTemporary(response.status)) {
      const problem = problemWith(response);
      if (problem !== null || response.status === 204) {
        await response.body?.cancel();
        return ended(problem ?? undefined);
      }
      opened();
      const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
      for (let part = await reader.read(); !part.done; part = await reader.read()) parser.read(part.value);
    }
  } catch {
    // The network failed or the connection was closed. Neither is an error of the app.
  }
  lost(parser.retry);
}

function headersFor(url: URL, lastEventId: string): Record<string, string> {
  // A server on another origin would have to allow this header, and refuse every new attempt if it does not.
  const mayContinue = globalThis.location === undefined || url.origin === location.origin;
  return { accept: "text/event-stream", ...(lastEventId !== "" && mayContinue && { "last-event-id": lastEventId }) };
}

function isTemporary(status: number): boolean {
  return status >= 500 || status === 429 || status === 408;
}

function problemWith({ ok, status, headers, url }: Response): Error | null {
  // Without the query, which can hold a token.
  const address = url.split("?")[0];
  if (!ok) return new Error(`${address} answered with status ${status}, so it is not asked again`);
  if (status === 204 || headers.get("content-type")?.startsWith("text/event-stream")) return null;
  return new Error(`${address} does not send events. Its content type has to be text/event-stream`);
}
