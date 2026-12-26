import type { FromPage } from "@harpy/bridge/host";
import type { Answer, EventSnapshot, FormFields, Outcome, PageMessage, Sender } from "@harpy/protocol";

/** What a page sends first: the session it wants to continue, if any. */
export interface Hello {
  readonly session: string | null;
  readonly received: number;
}

const ANSWERS: readonly unknown[] = ["allowed", "denied", "unanswered"] satisfies Answer[];
const MAX_AGENT_NAME = 100;

type Json = Readonly<Record<string, unknown>>;

const EVENT_FIELDS = {
  type: "string", value: "string", key: "string", checked: "boolean",
  button: "number", clientX: "number", clientY: "number",
  altKey: "boolean", ctrlKey: "boolean", metaKey: "boolean", shiftKey: "boolean",
  isComposing: "boolean",
  near: "boolean", height: "number", visibleFrom: "number", visibleTo: "number",
} as const satisfies Record<Exclude<keyof EventSnapshot, "detail" | "formData">, string>;

export function readHello(text: string): Hello {
  const { session, received } = object(JSON.parse(text));
  return { session: session === null ? null : string(session), received: count(received) };
}

/** Pages are untrusted, so only well-formed messages get through, with known fields only. */
export function readFrame(text: string): FromPage {
  const frame = object(JSON.parse(text));
  if ("confirmed" in frame) return { confirmed: count(frame["confirmed"]) };
  return { number: count(frame["number"]), message: readMessage(object(frame["message"])) };
}

function readMessage(message: Json): PageMessage {
  switch (message["kind"]) {
    case "start":
      return { kind: "start", view: count(message["view"]), feature: string(message["feature"]), url: url(message["url"]) };
    case "navigated":
      return { kind: "navigated", call: count(message["call"]), url: url(message["url"]), navigate: count(message["navigate"]) };
    case "stop":
      return { kind: "stop", view: count(message["view"]) };
    case "prepare":
      return { kind: "prepare", feature: string(message["feature"]) };
    case "event": {
      const { node, number, event } = object(message["message"]);
      return {
        kind: "event",
        view: count(message["view"]),
        message: { node: count(node), number: count(number), event: readEvent(object(event)) },
      };
    }
    case "deliver":
      return {
        kind: "deliver", call: count(message["call"]), ...readDelivery(message),
        ...(message["batch"] === undefined ? {} : { batch: string(message["batch"]) }),
      };
    case "submit":
      return { kind: "submit", id: string(message["id"]), ...readDelivery(message) };
    case "follow":
      return { kind: "follow", feature: string(message["feature"]), submitted: array(message["submitted"]).map(string) };
    case "outcome":
      return { kind: "outcome", call: count(message["call"]), outcome: readOutcome(object(message["outcome"])) };
    case "answer": {
      const { question, answer } = message;
      if (!ANSWERS.includes(answer)) throw invalid();
      return { kind: "answer", question: count(question), answer: answer as Answer };
    }
    case "describe":
      return { kind: "describe", call: count(message["call"]), feature: string(message["feature"]) };
    case "read":
      // The feature checks what is asked for.
      return { kind: "read", call: count(message["call"]), feature: string(message["feature"]), input: message["input"] };
    case "watch":
      return { kind: "watch", isWatching: message["isWatching"] === true };
    default:
      throw invalid();
  }
}

function readDelivery({ feature, sender, messages }: Json) {
  const named = array(messages).map(object).map(({ name, payload }) => ({ name: string(name), payload }));
  if (named.length === 0) throw invalid();
  // Each payload is checked by the feature, against the schema of its message.
  return { feature: string(feature), sender: readSender(object(sender)), messages: named };
}

/** A page can hide an agent behind its person. It gains nothing: the page acts for that person anyway. */
function readSender({ kind, name }: Json): Sender {
  // Who signed in is known from the connection.
  if (kind === "person") return { kind, user: null };
  if (kind === "agent") return { kind, name: string(name).slice(0, MAX_AGENT_NAME), user: null };
  throw invalid();
}

function readOutcome({ status, reason, message, fieldErrors }: Json): Outcome {
  switch (status) {
    case "done":
      return { status };
    case "refused":
      return {
        status, reason: string(reason), message: count(message),
        ...(fieldErrors === undefined ? {} : { fieldErrors: readFieldErrors(object(fieldErrors)) }),
      };
    case "failed":
      return { status, reason: string(reason) };
    default:
      throw invalid();
  }
}

function readEvent(event: Json): EventSnapshot {
  const fields = Object.entries(EVENT_FIELDS).filter(([name]) => event[name] !== undefined);
  for (const [name, type] of fields) if (typeof event[name] !== type) throw invalid();
  return {
    type: string(event["type"]),
    ...Object.fromEntries(fields.map(([name]) => [name, event[name]])),
    ...(event["formData"] === undefined ? {} : { formData: readFormData(object(event["formData"])) }),
    // Any JSON. What it means is up to the element that sent it, so handlers have to check it.
    ...(event["detail"] === undefined ? {} : { detail: event["detail"] }),
  };
}

function readFieldErrors(fields: Json): Readonly<Record<string, string>> {
  return Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, string(value)]));
}

function readFormData(fields: Json): FormFields {
  return Object.fromEntries(
    Object.entries(fields).map(([name, value]) => [name, Array.isArray(value) ? value.map(string) : string(value)])) as FormFields;
}

function object(value: unknown): Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw invalid();
  return value as Json;
}

function array(value: unknown): readonly unknown[] {
  if (!Array.isArray(value)) throw invalid();
  return value;
}

function string(value: unknown): string {
  if (typeof value !== "string") throw invalid();
  return value;
}

function url(value: unknown): string {
  const text = string(value);
  if (!/^https?:$/.test(URL.parse(text)?.protocol ?? "")) throw invalid();
  return text;
}

function count(value: unknown): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw invalid();
  return value as number;
}

function invalid(): Error {
  return new Error("Malformed message from a page");
}
