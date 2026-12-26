import type { Child } from "@harpy/jsx";
import type { FormFields, Outcome, Sender, User } from "@harpy/protocol";
import type { Live } from "@harpy/reactive";
import type { Message, Schema } from "./messages.ts";
import type { Acceptance } from "./accepted-socket.ts";
import type { FeatureConnection } from "./feature-connection.ts";
import type { Pages } from "./paged-items.ts";
import type { Params } from "./path.ts";
import type { Entity } from "./repository.ts";
import type { KeptState } from "./state-storage.ts";

/** Where a feature runs. */
export type Place = "background" | "page" | "server" | "both";
export const DEFAULT_PLACE: Place = "background";

/** Maps each message a feature receives to its payload. Payloads are plain data, because they may cross threads or a network. */
export type Messages = Record<string, any>;

// A message without a schema has an unknown payload type, and is sent without one.
type PayloadOf<P> = unknown extends P ? [] : [payload: P | FormFields];

/** Sends a message to another feature, wherever it runs. The outcome can be ignored: it never rejects. */
export type Send = <M extends Messages, Name extends keyof M & string>(
  feature: FeatureDefinition<M>,
  name: Name,
  ...payload: PayloadOf<M[Name]>
) => Promise<Outcome>;

/** Sends one of the feature's own messages, or a message to another feature. */
export type SendWithin<M extends Messages> = Send &
  (<Name extends keyof M & string>(name: Name, ...payload: PayloadOf<M[Name]>) => Promise<Outcome>);

/** Stands for the state of a list that loads its items page by page. */
export interface Paged<T extends Entity, Query extends object> {
  readonly item: T;
  readonly query: Query;
}

/** How to read a state. In a long list, say which items: `state({ search: "tea" })`. */
export type LiveState<S> = S extends Paged<infer T, infer Query> ? (...query: {} extends Query ? [query?: Query] : [query: Query]) => Pages<T> : Live<S>;

/** How code that runs once reads the state. It cannot wait for the items of a long list, so there it has to ask the repository. */
export type StateNow<S> = S extends Paged<any, any> ? never : Live<S>;

export interface Tools<S, M extends Messages> {
  /** The state, with the change of this message included. In a long list, ask the repository instead. */
  readonly state: StateNow<S>;
  /** Sends on behalf of whoever sent the message being handled. */
  readonly send: SendWithin<M>;
  /** The person or agent behind the message. */
  readonly sender: Sender;
}

export type Actions<S, M extends Messages> = { readonly [Name in keyof M]: Message<S, M[Name], Tools<S, M>> };

/** Opens another page of the app, or of the web. Takes the options of the browser's own `navigation.navigate`. */
export type Navigate = (url: string, options?: { readonly history?: "auto" | "push" | "replace" }) => void;

/** What a feature can say about its page. */
export interface TitleTools<S, P = {}> {
  readonly state: LiveState<S>;
  /** The values in the path, such as `id` for the route `/tasks/:id`. */
  readonly params: Live<P>;
  /** The address of the page. */
  readonly url: Live<URL>;
}

export interface RenderTools<S, M extends Messages, P = {}> extends TitleTools<S, P> {
  readonly send: SendWithin<M>;
  readonly navigate: Navigate;
}

/** Loads the state of one user. */
export type PersonalState<S> = (user: User) => S | Promise<S>;

/** Everything a feature consists of, as the code that runs it needs it. Authors write a chain with `defineFeature`. */
export interface FeatureParts<S, M extends Messages> {
  readonly description?: string;
  /** Where the feature shows. Without it, on every page. */
  readonly path?: string;
  readonly title?: string | ((tools: TitleTools<S, any>) => string);
  authorize?(user: User | null): boolean;
  readonly state?: S | PersonalState<S>;
  /** Loads the state and saves its changes, in place of the store. */
  readonly storage?: StateStorage;
  /** Opened when the feature starts. */
  readonly connections?: readonly FeatureConnection[];
  /** Where other programs can connect. */
  readonly accepts?: Acceptance;
  readonly actions?: Actions<S, M>;
  read?(state: S): unknown;
  /** What agents can ask for in a long list. */
  readonly readSchema?: Schema<object>;
  /** The steps that need to see every item, so that they cannot work if only some are loaded. */
  readonly needsAllItems?: readonly string[];
  /** The features whose state its views show too, by the name that `render` finds each one under. */
  readonly follows?: Follows;
  render?(tools: RenderTools<S, M, any>): Child;
}

export type Follows = Readonly<Record<string, FeatureDefinition<any>>>;

/** Keeps the state of one feature somewhere else. */
export interface StateStorage {
  /** Whether each user has a state of their own. */
  readonly isPersonal: boolean;
  /** Whether it loads the state page by page. */
  isPaged(user: User | null): boolean;
  /** `user` is null for a state that everyone shares. */
  open(user: User | null, report: (error: unknown) => void): Promise<KeptState>;
}

/** A feature that understands the messages `M` and has the state `S`. */
export interface FeatureDefinition<M extends Messages = {}, S = any> {
  readonly kind: "feature";
  readonly name: string;
  readonly place: Place;
  /** The pages it belongs to, such as `/tasks/:id`. Without it, all of them. */
  readonly path?: string | undefined;
  readonly description?: string | undefined;
  /** Missing in the page's code when the feature runs elsewhere. Called once, when the feature is first needed. */
  readonly create?: () => FeatureParts<S, M>;
}
