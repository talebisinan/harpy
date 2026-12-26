import type { GuidedMessage, Outcome, User } from "@harpy/protocol";

/**
 * The common interface of schema libraries such as Zod, Valibot and ArkType,
 * reduced to what is used here. See https://standardschema.dev.
 */
export interface Schema<T> {
  readonly "~standard": {
    readonly validate: (value: unknown) => SchemaResult<T> | Promise<SchemaResult<T>>;
    readonly types?: { readonly output: T } | undefined;
    /** Describes the payload to agents. See https://standardschema.dev/json-schema. */
    readonly jsonSchema?: { readonly input: (options: { readonly target: "draft-2020-12" }) => Record<string, unknown> };
  };
}

type SchemaResult<T> =
  | { readonly value: T; readonly issues?: undefined }
  | { readonly issues: readonly Issue[] };

interface Issue {
  readonly message: string;
  readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined;
}

export type FieldErrors = Readonly<Record<string, string>>;

/**
 * Thrown by a change, or by what comes after it, when a message breaks a rule. The sender gets the
 * reason, and `fieldErrors` if the rule is about certain fields of the payload.
 */
export class Refused extends Error {
  override readonly name = "Refused";
  readonly fieldErrors: FieldErrors | undefined;

  constructor(reason: string, { fieldErrors }: { readonly fieldErrors?: FieldErrors } = {}) {
    super(reason);
    this.fieldErrors = fieldErrors;
  }
}

/** Everything about a message but what it does. */
export interface About<P> {
  /** What the message does, in one line, for people and AI agents choosing between messages. */
  readonly description: string;
  /** The payload it takes. Leave it out for a message without payload. */
  readonly inputSchema?: Schema<P>;
  /**
   * What AI agents may do with it. They can always send it if this is left out.
   * With "askFirst" a person has to allow it each time, with "never" only people can send it.
   */
  readonly agents?: "always" | "askFirst" | "never";
  /** Who may send it, out of those who may use the feature. Checked on the server, like the feature's own `authorize`. */
  authorize?(user: User | null, payload: P): boolean;
}

/** A message computes the next state with `change`, does something else with `run`, or both in that order. */
export interface Message<S, P, Tools> extends About<P> {
  /** Returns new state and leaves the old one as it is. */
  change?(state: S, payload: P): S;
  run?(payload: P, tools: Tools): void | Promise<void>;
}

/** Describes a message to agents. Throws if its schema cannot be described. */
export function guideTo(name: string, { description, inputSchema, agents }: About<any>): GuidedMessage {
  let payload: GuidedMessage["payload"] = null;
  if (inputSchema !== undefined) {
    const { jsonSchema } = inputSchema["~standard"];
    if (jsonSchema === undefined) {
      throw new Error("its schema has no JSON Schema form. Zod and ArkType include one, Valibot needs toStandardJsonSchema");
    }
    payload = jsonSchema.input({ target: "draft-2020-12" });
  }
  return { name, description, payload, asksFirst: agents === "askFirst" };
}

/** Finds a message by a name that may come from an untrusted page. Refuses unknown ones. */
export function findMessage<M>(messages: Readonly<Record<string, M>>, name: string): M {
  const message = Object.hasOwn(messages, name) ? messages[name] : undefined;
  if (message === undefined) throw new Refused(`There is no message "${name}"`);
  return message;
}

/** Asks an `authorize` function. Anything but a clear yes, such as a promise, counts as a no. */
export function isYes(answer: unknown): boolean {
  return answer === true;
}

export function requireRight(user: User | null, isAllowed: boolean): void {
  if (!isAllowed) throw new Refused(whyNot(user));
}

/** The outcome for someone who may not use the feature at all. */
export function noRight(user: User | null): Outcome {
  return { status: "refused", reason: whyNot(user), message: 0 };
}

function whyNot(user: User | null): string {
  return user === null ? "Sign in first" : "You are not allowed to do this";
}

/** Returns the payload if it fits the message, and refuses it if it does not. */
export function checkPayload<P>({ inputSchema }: About<P>, payload: unknown): P {
  if (inputSchema !== undefined) return check(inputSchema, payload);
  if (payload !== undefined) throw new Refused("This message has no payload");
  return undefined as P;
}

/** Returns `value` as the schema gives it back, and refuses it if it does not fit. */
export function check<T>(schema: Schema<T>, value: unknown): T {
  const result = schema["~standard"].validate(value);
  if (result instanceof Promise) throw new Error("Message schemas must not be asynchronous");
  if (result.issues) throw refusalFor(result.issues);
  return result.value;
}

function refusalFor(issues: readonly Issue[]): Refused {
  const fieldErrors: Record<string, string> = {};
  for (const { path = [], message } of issues) {
    // The first problem of a field is the one to fix first.
    if (path.length > 0) fieldErrors[path.map(step => String(typeof step === "object" ? step.key : step)).join(".")] ??= message;
  }
  const reason = issues.map(({ message }) => message).join(", ");
  return new Refused(reason, Object.keys(fieldErrors).length === 0 ? {} : { fieldErrors });
}
