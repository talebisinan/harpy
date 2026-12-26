import type { HostMessage, PageMessage } from "@harpy/protocol";

/**
 * What travels over a socket. Numbered frames are kept by the sender until
 * the other side confirms them, so a dropped connection loses nothing.
 */
export interface Frame<M> {
  readonly number: number;
  readonly message: M;
}

/** `user` is the id of who signed in. */
export type Greeting =
  /** The session is new. Anything known from before is gone. */
  | { readonly session: string; readonly user: string | null; readonly fresh: true }
  /** The session continues. `received` is the last frame the server got. */
  | { readonly session: string; readonly user: string | null; readonly fresh: false; readonly received: number };

export type FromServer = Greeting | { readonly confirmed: number } | Frame<HostMessage>;
export type FromPage = { readonly confirmed: number } | Frame<PageMessage>;

const COMMIT_HEADER = 4;

/** Commits use a compact binary form. Everything else is JSON. */
export function encodeForPage(frame: FromServer): string | Uint8Array<ArrayBuffer> {
  if (!("message" in frame) || frame.message.kind !== "commit") return JSON.stringify(frame);
  const { view, seen, batch } = frame.message;
  const text = new TextEncoder().encode(batch.text);
  const bytes = new Uint8Array((COMMIT_HEADER + batch.ops.length) * 4 + text.length);
  const numbers = new Int32Array(bytes.buffer, 0, COMMIT_HEADER + batch.ops.length);
  numbers.set([frame.number, view, seen, batch.ops.length]);
  numbers.set(batch.ops, COMMIT_HEADER);
  bytes.set(text, numbers.byteLength);
  return bytes;
}

export function decodeForPage(data: string | ArrayBuffer): FromServer {
  if (typeof data === "string") return JSON.parse(data) as FromServer;
  const [number = 0, view = 0, seen = 0, length = 0] = new Int32Array(data, 0, COMMIT_HEADER);
  const textStart = (COMMIT_HEADER + length) * 4;
  const ops = new Int32Array(data.slice(COMMIT_HEADER * 4, textStart));
  const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(data.slice(textStart));
  return { number, message: { kind: "commit", view, seen, batch: { ops, text } } };
}
