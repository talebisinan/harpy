import type { EventMessage } from "./events.ts";
import type { PatchBatch } from "./patches.ts";

/** One message for a feature. */
export interface NamedMessage {
  readonly name: string;
  readonly payload: unknown;
}

/**
 * A person who signed in, as the app's `authenticate` returned them. Apps add
 * their own fields with `declare module "@harpy/harpy" { interface User { ... } }`.
 */
export interface User {
  /** Tells people apart. Two sign-ins with the same id share their private state. */
  readonly id: string;
}

/** Who is behind a message. Harpy sets it from where the message came in, never from what the message says. */
export type Sender = {
  /** Who signed in, or whom an agent works for. Null for a visitor, and in features that run in the browser. */
  readonly user: User | null;
} & (
  | { readonly kind: "person" }
  /** Agents choose their own name, so it says who they claim to be. */
  | { readonly kind: "agent"; readonly name: string }
  /** A connection of the feature with this name, such as its WebSocket. */
  | { readonly kind: "feature"; readonly name: string }
);

/** What an agent wants to do that needs a person's yes. */
export interface ApprovalRequest {
  readonly feature: string;
  readonly agent: string;
  readonly actions: readonly { readonly description: string; readonly payload: unknown }[];
}

export type Answer = "allowed" | "denied" | "unanswered";

/** What agents can know and do in a feature. */
export interface AgentGuide {
  readonly description: string | undefined;
  /** Null if agents may not see the state. */
  readonly reading: ReadingGuide | null;
  readonly messages: readonly GuidedMessage[];
}

export interface ReadingGuide {
  /** The JSON Schema of what to ask for in a long list, or null if the answer is the whole state. */
  readonly input: Readonly<Record<string, unknown>> | null;
}

export interface GuidedMessage {
  readonly name: string;
  readonly description: string;
  /** The JSON Schema of the payload, or null for a message without one. */
  readonly payload: Readonly<Record<string, unknown>> | null;
  readonly asksFirst: boolean;
}

/** What became of the messages that were sent together. */
export type Outcome =
  | { readonly status: "done" }
  /** Nothing changed. `message` is the position of the one that was refused. */
  | {
      readonly status: "refused";
      readonly reason: string;
      readonly message: number;
      /** What is wrong with which field of the payload, by its path, such as "email" or "address.city". */
      readonly fieldErrors?: Readonly<Record<string, string>>;
    }
  /** Something broke, or the connection was lost before an answer came. */
  | { readonly status: "failed"; readonly reason: string };

/** Who sent a message, as the debugging view of one page may know it. */
export type RecordedSender =
  | { readonly kind: "thisPage" | "otherPage" }
  /** Another user. Nothing else about them is told. */
  | { readonly kind: "otherUser" }
  | { readonly kind: "agent" | "feature"; readonly name: string }
  /** It arrived through the database that several servers share. */
  | { readonly kind: "otherServer" };

/** One change of a state. Values are shortened JSON, and null where there was or is nothing. */
export interface RecordedChange {
  /** Where in the state, such as `[tea].name`. Items are named by their id. Empty for the whole state. */
  readonly path: string;
  readonly before: string | null;
  readonly after: string | null;
}

/** What the debugging view shows about messages that were sent together. */
export interface MessageRecord {
  readonly kind: "message";
  /** The same for both records of a message that ran in the browser and on the server. */
  readonly key: string;
  readonly at: number;
  readonly feature: string;
  readonly place: "page" | "background" | "server";
  readonly sender: RecordedSender;
  /** Payloads are shortened JSON, or null if there is none. */
  readonly messages: readonly { readonly name: string; readonly payload: string | null }[];
  readonly changes: readonly RecordedChange[];
  /** Whether there were more changes than `changes` lists. */
  readonly hasMoreChanges: boolean;
  /** Null while it is running. */
  readonly outcome: Outcome | null;
  /** How long it took, in milliseconds. */
  readonly duration: number | null;
}

/** What the debugging view shows about an error in the view of a feature, or one that kept the feature from starting. */
export interface ErrorRecord {
  readonly kind: "error";
  readonly key: string;
  readonly at: number;
  readonly feature: string;
  readonly place: MessageRecord["place"];
  /** What failed: the start of the feature, something that shows or updates, or the handler of an event. */
  readonly during: "start" | "update" | "event";
  /** Whether an `<ErrorBoundary>` took care of it. */
  readonly isCaught: boolean;
  readonly error: string;
  readonly stack: string | null;
}

export type DebugRecord = MessageRecord | ErrorRecord;

interface Call {
  /** Chosen by the side that asks, to match the outcome with it. */
  readonly call: number;
  readonly feature: string;
  readonly sender: Sender;
  /** Applied together: either all of them change the state, or none does. */
  readonly messages: readonly NamedMessage[];
  /** The group of updates it belongs to, which the page shows in one frame. */
  readonly batch?: string | undefined;
}

interface CallOutcome {
  readonly kind: "outcome";
  readonly call: number;
  readonly outcome: Outcome;
}

/** From a browser's copy of a feature to the server, which decides about its state. */
export type FollowerMessage =
  /** Asks for the state and all later changes. `submitted` are the ids still without an outcome. */
  | { readonly kind: "follow"; readonly feature: string; readonly submitted: readonly string[] }
  | {
      readonly kind: "submit";
      readonly feature: string;
      readonly id: string;
      readonly sender: Sender;
      readonly messages: readonly NamedMessage[];
    };

/** The person at the page may not use the feature. */
export interface Forbidden {
  readonly kind: "forbidden";
  readonly feature: string;
}

/** From the server to the browsers' copies of a feature. */
export type AuthorityMessage =
  /** `applied` are the ids, out of those asked about, that this state includes. */
  | { readonly kind: "snapshot"; readonly feature: string; readonly state: unknown; readonly applied: readonly string[] }
  | { readonly kind: "applied"; readonly feature: string; readonly id: string | null; readonly messages: readonly NamedMessage[] }
  | { readonly kind: "settled"; readonly feature: string; readonly id: string; readonly outcome: Outcome }
  | Forbidden
  /** The state could not be loaded. */
  | { readonly kind: "unavailable"; readonly feature: string }
  /** The server does not know this page any more, so its copies have to follow again. */
  | { readonly kind: "forgotten"; readonly feature: string };

/** From the place of a view to the place of a feature that the view follows, in the same browser. The page passes it on. */
export type StateRequest =
  /** Asks for the state, now and after every change. `place` is the part of the browser that the feature runs in, in case the page has not met it. */
  | { readonly kind: "followState"; readonly feature: string; readonly place: "background" | "page" }
  | { readonly kind: "unfollowState"; readonly feature: string };

/** The answers, on their way back to the views. */
export type StateAnswer =
  /** The whole state. */
  | { readonly kind: "state"; readonly feature: string; readonly state: unknown }
  /** There will be none, because the person may not use the feature. */
  | { readonly kind: "noState"; readonly feature: string; readonly reason: "forbidden" }
  /** There will be none. `problem` ends the sentence that begins with what cannot follow what. */
  | { readonly kind: "noState"; readonly feature: string; readonly reason: "failed"; readonly problem: string };

/**
 * The followed feature runs in the same place as the view, which reads its state there. The page says so to a place
 * in the browser. A server says so to the page, which then knows where messages for the feature go.
 */
export interface StateHere {
  readonly kind: "stateHere";
  readonly feature: string;
}

/** From the page to the place where features run. */
export type PageMessage =
  /** `url` is the address of the page. */
  | { readonly kind: "start"; readonly view: number; readonly feature: string; readonly url: string }
  /** The page has this address now. The outcome follows once the views show it. `navigate` is the last one it carried out for them. */
  | { readonly kind: "navigated"; readonly call: number; readonly url: string; readonly navigate: number }
  | { readonly kind: "stop"; readonly view: number }
  /** The page may show this feature soon, so its state can be loaded. */
  | { readonly kind: "prepare"; readonly feature: string }
  | { readonly kind: "event"; readonly view: number; readonly message: EventMessage }
  | ({ readonly kind: "deliver" } & Call)
  | CallOutcome
  | FollowerMessage
  | AuthorityMessage
  | StateRequest
  | StateAnswer
  | StateHere
  | { readonly kind: "answer"; readonly question: number; readonly answer: Answer }
  | { readonly kind: "describe"; readonly call: number; readonly feature: string }
  | { readonly kind: "read"; readonly call: number; readonly feature: string; readonly input?: unknown }
  /** Asks for a record of every message, starting with the latest ones. Ignored unless the app is being debugged. */
  | { readonly kind: "watch"; readonly isWatching: boolean };

/** From the place where features run to the page. `seen` is the last event taken into account. */
export type HostMessage =
  | { readonly kind: "commit"; readonly view: number; readonly seen: number; readonly batch: PatchBatch }
  | { readonly kind: "seen"; readonly view: number; readonly seen: number }
  /** There is nothing to show: the view could not start, or it follows a feature that the person may not use. */
  | { readonly kind: "broken"; readonly view: number; readonly reason: "failed" | "forbidden" }
  /** What the title of the page should be while this view shows. */
  | { readonly kind: "title"; readonly view: number; readonly title: string }
  /** Asks for another address. The numbers count up from 1. */
  | { readonly kind: "navigate"; readonly number: number; readonly url: string; readonly history: "auto" | "push" | "replace" }
  | ({ readonly kind: "send" } & Call)
  | CallOutcome
  | FollowerMessage
  | AuthorityMessage
  | StateRequest
  | StateAnswer
  | StateHere
  /** The updates of this feature belong to a group from here on, until the group is closed. */
  | { readonly kind: "openGroup"; readonly group: string; readonly feature: string }
  | { readonly kind: "closeGroup"; readonly group: string }
  /** What one message of the group changed right away has been sent. */
  | { readonly kind: "updated"; readonly group: string }
  | { readonly kind: "ask"; readonly question: number; readonly request: ApprovalRequest }
  /** The question does not need an answer any more. */
  | { readonly kind: "withdraw"; readonly question: number }
  | { readonly kind: "recorded"; readonly records: readonly DebugRecord[] }
  | { readonly kind: "described"; readonly call: number; readonly guide: AgentGuide }
  /** The part of the state that agents may see, as JSON. */
  | { readonly kind: "reading"; readonly call: number; readonly json: string }
  /** The person lost or gained a right, so the page has to start over. */
  | { readonly kind: "reload" }
  | { readonly kind: "failed"; readonly reason: string };
