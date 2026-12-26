import type { Child } from "@harpy/jsx";
import type { User } from "@harpy/protocol";
import {
  DEFAULT_PLACE, type Actions, type FeatureDefinition, type FeatureParts, type LiveState, type Messages, type Paged, type PersonalState, type RenderTools,
  type TitleTools, type Tools,
} from "./feature.ts";
import type { AcceptedBy, AcceptTools, WithSockets } from "./accepted-socket.ts";
import {
  eventSourceOf, webSocketOf, type EventTools, type FeatureAddress, type FeatureConnection, type SocketTools, type WithSocket,
} from "./feature-connection.ts";
import type { HandledBy } from "./incoming.ts";
import { itemActions, storageOf, type ItemMessages, type Items, type RepositoryChoice } from "./item-actions.ts";
import type { About, Message, Schema } from "./messages.ts";
import { Path, type ParamsOf } from "./path.ts";
import { mapValues } from "./records.ts";
import type { AnyRepository, Entity, PagedRepository, Repository } from "./repository.ts";

type AnyMessage = Message<any, any, any>;
/** Changing a long list as a whole is up to its database. */
type Change<S, P> = S extends Paged<any, any> ? never : (state: S, payload: P) => S;
type Check<S> = S extends Paged<any, any> ? never : (state: S) => void;
/** What agents get: the whole state, or the items of one page. */
type Readable<S> = S extends Paged<infer T, any> ? Items<T> : S;
type QueryOf<S> = S extends Paged<any, infer Query> ? Query : never;
/** What `render` and `title` get for a feature with the state `S` that theirs follows as `Name`. */
type Following<Name extends string, S> = Readonly<Record<Name, LiveState<S>>>;
/** What `render` has by itself, so nothing else can be called that. */
const OWN_TOOLS: readonly string[] = ["state", "send", "params", "url", "navigate"] satisfies (keyof RenderTools<unknown, {}>)[];

/** What agents can ask for. Schema libraries give optional fields as `undefined` when they are missing. */
export interface AboutReading<Query> {
  readonly inputSchema: Schema<{ [Name in keyof Query]: Query[Name] | undefined }>;
}

/** What the steps have said so far. */
interface Steps extends Omit<FeatureParts<any, any>, "actions"> {
  readonly actions: Readonly<Record<string, AnyMessage>>;
  readonly validate?: (state: any) => void;
  /** The actions that every list has. */
  readonly itemActions?: Readonly<Record<string, AnyMessage>>;
}

/** Describes a feature step by step. It runs on its own and talks through messages. */
export function defineFeature(name: string): NewFeature {
  return new NewFeature(name, { actions: {} });
}

/** A feature with the state `S` that understands the messages `M`. Each step returns a new one. */
export class Feature<S, M extends Messages, Extra = {}, Params = {}, Followed = {}> implements FeatureDefinition<M, S> {
  readonly kind = "feature";
  readonly place = DEFAULT_PLACE;
  protected readonly steps: Steps;

  constructor(readonly name: string, steps: Steps) {
    this.steps = steps;
  }

  readonly create = (): FeatureParts<S, M> => {
    const { validate, actions, itemActions: _, ...parts } = this.steps;
    const checked = validate === undefined ? actions : mapValues(actions, action => validated(action, validate));
    return { ...parts, actions: checked as Actions<S, M>, needsAllItems: this.#stepsForAllItems() };
  };

  get path(): string | undefined {
    return this.steps.path;
  }

  get description(): string | undefined {
    return this.steps.description;
  }

  /**
   * Shows the feature only on this page, such as `/tasks` or `/tasks/:id`. `render` finds the values in `params`.
   * `:id?` can be missing, and `*` at the end stands for anything. `/*` alone is for pages that do not exist.
   */
  route<const Text extends string>(path: Text): Feature<S, M, Extra, ParamsOf<Text>, Followed> {
    return this.with({ path: new Path(path).text }) as Feature<S, M, Extra, any, Followed>;
  }

  /** The title of the page while the feature shows. A function can use its state and keeps the title up to date. */
  title(title: string | ((tools: TitleTools<S, Params> & Followed) => string)): this {
    return this.with({ title: title as NonNullable<Steps["title"]> });
  }

  /**
   * Shows the state of another feature in the views of this one. `render` and `title` find it under `name`, live
   * like their own `state`. They can only read it: it changes through the messages of the feature it belongs to.
   */
  follow<Name extends string, Other>(name: Name, feature: FeatureDefinition<any, Other>): Feature<S, M, Extra, Params, Followed & Following<Name, Other>> {
    const { follows = {} } = this.steps;
    const problem =
      feature.name === this.name ? "itself. `render` has its own state as `state`"
      : OWN_TOOLS.includes(name) ? `"${feature.name}" as "${name}", which \`render\` has already`
      : Object.hasOwn(follows, name) ? `"${feature.name}" as "${name}", which is "${follows[name]!.name}" already`
      : null;
    if (problem !== null) throw new Error(`"${this.name}" cannot follow ${problem}`);
    return this.with({ follows: { ...follows, [name]: feature } }) as Feature<S, M, Extra, Params, any>;
  }

  /** What the feature is for, in one line, for AI agents. */
  describe(description: string): this {
    return this.with({ description });
  }

  /**
   * Who may see and use the feature. Only for `runOn.server` and `runOn.both`, since a browser cannot enforce it.
   * Without it, everyone who signed in may, or everyone at all if the app has no sign-in.
   */
  authorize(isAllowed: (user: User | null) => boolean): this {
    return this.with({ authorize: isAllowed });
  }

  /** What AI agents may see, as plain data. A list of items shows all of them, anything else shows nothing without this. */
  read(select: (state: Readable<S>) => unknown): Feature<S, M, Extra, Params, Followed>;
  /** For a list that loads its items page by page: also says what agents can ask for, such as a search. */
  read(about: AboutReading<QueryOf<S>>, select?: (state: Readable<S>) => unknown): Feature<S, M, Extra, Params, Followed>;
  read(first: AboutReading<any> | ((state: any) => unknown), second?: (state: any) => unknown): Feature<S, M, Extra, Params, Followed> {
    const select = typeof first === "function" ? first : second;
    return this.with({ ...(typeof first === "object" && { readSchema: first.inputSchema }), ...(select && { read: select }) });
  }

  /** Checks a rule after every change, whichever message made it. Throw `Refused` to keep the change from happening. */
  validate(check: Check<S>): Feature<S, M, Extra, Params, Followed> {
    return this.with({ validate: check });
  }

  /** Says something else about a message that is already there, such as who may send it. */
  action<Name extends keyof M & string>(name: Name, about: Partial<About<M[Name]>>): Feature<S, M, Extra, Params, Followed>;
  /** Adds a message without payload. `change` returns the new state and leaves the old one as it is. */
  action<Name extends string>(name: Name, description: string, change?: Change<S, undefined>): Feature<S, M & Record<Name, unknown>, Extra, Params, Followed>;
  /** Adds a message. `change` returns the new state and leaves the old one as it is. */
  action<Name extends string, P = unknown>(name: Name, about: About<P>, change?: Change<S, P>): Feature<S, M & Record<Name, P>, Extra, Params, Followed>;
  action(name: string, about: string | Partial<About<any>>, change?: Change<S, any>): Feature<S, any, any, Params, Followed> {
    if (change !== undefined && this.#actionNamed(name) !== undefined) throw new Error(`"${this.name}" already has an action "${name}"`);
    return this.#withAction(name, { ...(typeof about === "string" ? { description: about } : about), ...(change && { change }) });
  }

  /**
   * Does something after the change of a message, such as sending an email. The outcome waits for it.
   * It happens once, on the server if the feature runs there.
   */
  after<Name extends keyof M & string>(name: Name, run: (payload: M[Name], tools: Tools<S, M> & Extra) => void | Promise<void>): Feature<S, M, Extra, Params, Followed> {
    if (this.#actionNamed(name)?.run !== undefined) throw new Error(`"${this.name}" already does something after "${name}"`);
    return this.#withAction(name, { run });
  }

  /**
   * Opens a WebSocket when the feature starts, and calls back for every message. A lost connection
   * comes back by itself. Steps after this one, such as `after`, can answer with `socket.send`.
   */
  webSocket<T = any>(address: FeatureAddress, handledBy: HandledBy<T, SocketTools<S, M>>): Feature<S, M, Extra & WithSocket, Params, Followed> {
    if (this.steps.connections?.some(({ kind }) => kind === "webSocket")) throw new Error(`"${this.name}" already has a WebSocket`);
    return this.#withConnection(webSocketOf(address, handledBy));
  }

  /** Listens to server-sent events from when the feature starts, and calls back for each one. */
  eventSource<T = any>(address: FeatureAddress, handledBy: HandledBy<T, EventTools<S, M>>): Feature<S, M, Extra, Params, Followed> {
    return this.#withConnection(eventSourceOf(address, handledBy));
  }

  /**
   * Lets other programs open a WebSocket to the feature at this path, and calls back for every message. Only for
   * `runOn.server` and `runOn.both`. What a program causes counts as sent by an agent of the user that `authenticate`
   * finds. `authorize` next to the callbacks says which programs may connect at all. Steps after this one, such as `after`, reach all connected programs with `sockets`.
   */
  acceptWebSocket<T = any>(path: `/${string}`, handledBy: AcceptedBy<T, AcceptTools<S, M>>): Feature<S, M, Extra & WithSockets, Params, Followed> {
    if (this.steps.accepts !== undefined) throw new Error(`"${this.name}" already accepts WebSockets`);
    return this.with({ accepts: { path, handledBy } }) as Feature<S, M, any, Params, Followed>;
  }

  /** How it looks. Runs once per mount. Keep view-only state, such as a draft, in here with `createState`. */
  render(render: (tools: RenderTools<S, M, Params> & Followed) => Child): Feature<S, M, Extra, Params, Followed> {
    return this.with({ render });
  }

  /** The ones that a list could not have if only some of its items are loaded. */
  #stepsForAllItems(): readonly string[] {
    const { actions, validate, itemActions = {} } = this.steps;
    const own = Object.keys(actions).filter(name => actions[name]!.change !== undefined && actions[name]!.change !== itemActions[name]?.change);
    return [...(validate === undefined ? [] : ["validate"]), ...own.map(name => `the function in the action "${name}"`)];
  }

  #withConnection(connection: FeatureConnection): Feature<S, M, any, Params, Followed> {
    return this.with({ connections: [...(this.steps.connections ?? []), connection] });
  }

  /** A copy that says more. */
  protected with(more: Partial<Steps>): this {
    return new (this.constructor as new (name: string, steps: Steps) => this)(this.name, { ...this.steps, ...more });
  }

  #actionNamed(name: string): AnyMessage | undefined {
    const { actions } = this.steps;
    return Object.hasOwn(actions, name) ? actions[name] : undefined;
  }

  #withAction(name: string, more: Partial<AnyMessage>): this {
    return this.with({ actions: { ...this.steps.actions, [name]: { ...this.#actionNamed(name), ...more } as AnyMessage } });
  }
}

/** A feature whose state is still to be said. */
class NewFeature<Params = {}, Followed = {}> extends Feature<undefined, {}, {}, Params, Followed> {
  override route<const Text extends string>(path: Text): NewFeature<ParamsOf<Text>, Followed> {
    return super.route(path) as NewFeature<ParamsOf<Text>, Followed>;
  }

  override follow<Name extends string, Other>(name: Name, feature: FeatureDefinition<any, Other>): NewFeature<Params, Followed & Following<Name, Other>> {
    return super.follow(name, feature) as NewFeature<Params, any>;
  }

  /**
   * The state at the start. It changes only through messages. On the server
   * everyone shares it. Write a function to give each user a state of their own.
   */
  state<S>(state: PersonalState<S>): Feature<S, {}, {}, Params, Followed>;
  state<S>(state: S): Feature<S, {}, {}, Params, Followed>;
  state(state: unknown): Feature<any, {}, {}, Params, Followed> {
    return this.with({ state });
  }

  /** Makes the state a list of such items, with the messages `add`, `update` and `remove`. */
  schema<T extends Entity>(schema: Schema<T>): ListFeature<T, Params, Followed> {
    const actions = itemActions(schema);
    return new ListFeature(this.name, { ...this.steps, state: [], read: (items: Items<T>) => items, actions, itemActions: actions });
  }
}

class ListFeature<T extends Entity, Params = {}, Followed = {}> extends Feature<Items<T>, ItemMessages<T>, {}, Params, Followed> {
  override route<const Text extends string>(path: Text): ListFeature<T, ParamsOf<Text>, Followed> {
    return super.route(path) as ListFeature<T, ParamsOf<Text>, Followed>;
  }

  override follow<Name extends string, Other>(name: Name, feature: FeatureDefinition<any, Other>): ListFeature<T, Params, Followed & Following<Name, Other>> {
    return super.follow(name, feature) as ListFeature<T, Params, any>;
  }

  /**
   * Loads and stores the items. Write a function to give each user items of their own.
   * Without it they start empty, and `serveApp({ database })` keeps them.
   * With a `PagedRepository`, only the items that somebody looks at are loaded.
   */
  repository<Query extends object>(repository: RepositoryChoice<PagedRepository<T, Query>>): Feature<Paged<T, Query>, ItemMessages<T>, {}, Params, Followed>;
  repository(repository: RepositoryChoice<Repository<T>>): Feature<Items<T>, ItemMessages<T>, {}, Params, Followed>;
  repository(repository: RepositoryChoice<AnyRepository<T>>): Feature<any, ItemMessages<T>, {}, Params, Followed> {
    return this.with({ storage: storageOf(repository) });
  }
}

function validated(action: AnyMessage, validate: (state: unknown) => void): AnyMessage {
  const { change } = action;
  if (change === undefined) return action;
  return {
    ...action,
    change(state, payload) {
      const next = change(state, payload);
      validate(next);
      return next;
    },
  };
}
