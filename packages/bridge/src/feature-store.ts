import type { AgentGuide, DebugRecord, User } from "@harpy/protocol";
import { Scope, untracked } from "@harpy/reactive";
import type { FeatureDefinition, FeatureParts, Follows, Messages, Place } from "./feature.ts";
import { guideTo, isYes } from "./messages.ts";
import { describeReading } from "./paged-items.ts";
import type { Recorder, Viewer } from "./recorder.ts";
import type { ReloadMemory } from "./reload-memory.ts";
import type { ViewErrors } from "./view-errors.ts";
import { mayConnect } from "./accepted-socket.ts";
import { RunningFeature, type Surroundings } from "./running-feature.ts";
import type { KeptState, StateKeeper } from "./state-storage.ts";
import { surroundingsIn } from "./store-surroundings.ts";
import { SubmissionLog } from "./submission-log.ts";

export interface StoreOptions {
  /** Whether a feature that does not say who may use it is only for people who signed in. */
  readonly requiresSignIn?: boolean;
  /** How long the private state of a user stays in memory after its last use. It is loaded again when needed. */
  readonly keepStateFor?: number;
  /** Shares states between servers. Without it, they exist only in this process. */
  readonly keeper?: StateKeeper;
  readonly onError?: (error: unknown) => void;
  /** What the connections of features can reach. Without it, only the other features in this store. */
  readonly surroundings?: () => Surroundings;
  /** Records messages for the debugging view. */
  readonly recorder?: Recorder | undefined;
  /** During development, continues with the states from before the code changed. */
  readonly memory?: ReloadMemory | undefined;
}

/** The features that run in one place, each started when it is first needed. */
export class FeatureStore {
  readonly #definitions: ReadonlyMap<string, FeatureDefinition<any>>;
  /** Features that are only known because another one here follows them. */
  readonly #included = new Map<string, FeatureDefinition<any>>();
  readonly #requiresSignIn: boolean;
  readonly #scope = new Scope(null);
  readonly #parts = new Map<string, FeatureParts<any, Messages>>();
  readonly #running = new Map<string, RunningFeature | Promise<RunningFeature>>();
  /** Outlive the states, so that a page that was offline for long does not repeat what already happened. */
  readonly #logs = new Map<string, SubmissionLog>();
  readonly #guides = new Map<string, AgentGuide>();
  readonly #keepStateFor: number;
  readonly #keeper: StateKeeper | undefined;
  readonly #onError: (error: unknown) => void;
  readonly #surroundings: () => Surroundings;
  readonly #recorder: Recorder | undefined;
  readonly #memory: ReloadMemory | undefined;

  constructor(
    definitions: ReadonlyMap<string, FeatureDefinition<any>>,
    { requiresSignIn = false, keepStateFor = 300_000, keeper, onError = console.error, surroundings, recorder, memory }: StoreOptions = {},
  ) {
    this.#onError = onError;
    this.#recorder = recorder;
    this.#memory = memory;
    const own = surroundingsIn(this);
    this.#surroundings = surroundings ?? (() => own);
    this.#keeper = keeper;
    keeper?.watch(changed => {
      const affected = changed === null ? [...this.#running.values()] : [this.#running.get(changed)];
      // One that is just starting may have read the state before the change.
      for (const running of affected) Promise.resolve(running).then(feature => feature?.catchUp()).catch(onError);
    });
    this.#keepStateFor = keepStateFor;
    this.#definitions = definitions;
    this.#requiresSignIn = requiresSignIn;
  }

  get names(): readonly string[] {
    return [...this.#definitions.keys()];
  }

  /** The features that other programs can connect to, by path. */
  accepting(): ReadonlyMap<string, string> {
    const byPath = new Map<string, string>();
    for (const name of this.names) {
      const path = this.#partsOf(name).accepts?.path;
      if (path === undefined) continue;
      const other = byPath.get(path);
      if (other !== undefined) throw new Error(`"${other}" and "${name}" both accept WebSockets at ${path}`);
      byPath.set(path, name);
    }
    return byPath;
  }

  has(name: string): boolean {
    return this.#find(name) !== undefined;
  }

  /** Makes a feature known that another one here follows, if its code is here. A page may have that code for this reason alone. */
  include(definition: FeatureDefinition<any>): void {
    if (definition.create !== undefined && !this.has(definition.name)) this.#included.set(definition.name, definition);
  }

  /** The features whose state the views of this one show too. Throws if one of them runs where those views cannot have its state. */
  followedBy(name: string): Follows | undefined {
    const { follows } = this.#partsOf(name);
    if (follows !== undefined) for (const followed of Object.values(follows)) requireSamePlace(this.#find(name)!, followed);
    return follows;
  }

  /** Whether the feature also runs on the server, which then decides about its state. */
  isShared(name: string): boolean {
    return this.#definitions.get(name)?.place === "both";
  }

  /** Whether its state is kept outside this process, so that changes take a moment. */
  isKept(name: string): boolean {
    if (!this.has(name)) return false;
    const { state, storage } = this.#partsOf(name);
    return storage !== undefined || (this.#keeper !== undefined && state !== undefined);
  }

  isAllowed(name: string, user: User | null): boolean {
    const parts = this.#partsOf(name);
    if (user === null && this.#requiresSignIn && isPersonal(parts)) return false;
    if (parts.authorize === undefined) return user !== null || !this.#requiresSignIn;
    return isYes(parts.authorize(user));
  }

  /** Whether a program of this user may open a WebSocket to the feature. */
  mayConnect(name: string, user: User | null): boolean {
    const { accepts } = this.#partsOf(name);
    return accepts !== undefined && this.isAllowed(name, user) && mayConnect(accepts, user);
  }

  /** The running feature, with the state that this user sees. A promise while that state is loading. */
  open(name: string, user: User | null): RunningFeature | Promise<RunningFeature> {
    const parts = this.#partsOf(name);
    const owner = isPersonal(parts) ? user : null;
    if (owner === null && isPersonal(parts)) throw new Error(`Each user has their own "${name}", so serveApp needs \`authenticate\``);
    const key = owner === null ? name : JSON.stringify([name, owner.id]);
    return this.#running.get(key) ?? this.#load(key, name, parts, owner);
  }

  /** Gets the state from where it is kept, and starts the feature with it. */
  #load(key: string, name: string, parts: FeatureParts<any, Messages>, owner: User | null): RunningFeature | Promise<RunningFeature> {
    const { state, storage } = parts;
    if (storage?.isPaged(owner)) requirePaged(name, this.#find(name)!.place, parts);
    const start = (state: unknown) => (owner === null ? new RunningFeature(name, parts, state) : this.#startPersonal(key, name, parts, state));
    const initial = () => (owner === null ? state : this.#scope.run(() => untracked(() => state(owner))));
    const kept = storage?.open(owner, this.#onError) ?? (state === undefined ? undefined : this.#keeper?.open(key, initial));
    if (kept !== undefined) return this.#whenReady(key, owner, this.#startKept(kept, start));
    const begin = (state: unknown) => this.#memory?.begin(key, parts, state, start) ?? start(state);
    const loaded: unknown = initial();
    if (loaded instanceof Promise) return this.#whenReady(key, owner, loaded.then(begin));
    const feature = begin(loaded);
    this.#begin(key, owner, feature);
    return feature;
  }

  #begin(key: string, owner: User | null, feature: RunningFeature): void {
    this.#running.set(key, feature);
    this.#record(feature, owner);
    feature.connect(owner, this.#surroundings(), this.#onError);
  }

  async #startKept(opening: Promise<KeptState>, start: (state: unknown) => RunningFeature): Promise<RunningFeature> {
    const kept = await opening;
    const feature = start(kept.state);
    await feature.keepIn(kept);
    return feature;
  }

  /** Nobody gets the feature before it is up to date, and everybody waits for the same one. */
  #whenReady(key: string, owner: User | null, starting: Promise<RunningFeature>): Promise<RunningFeature> {
    const ready = starting.then(
      feature => {
        this.#begin(key, owner, feature);
        return feature;
      },
      error => {
        // The next attempt may work.
        this.#running.delete(key);
        throw error;
      },
    );
    this.#running.set(key, ready);
    return ready;
  }

  /** Ends the connections of all features. */
  disconnect(): void {
    for (const running of this.#running.values()) {
      if (running instanceof Promise) running.then(feature => feature.disconnect(), () => {});
      else running.disconnect();
    }
  }

  /** Starts a feature whose state comes from the server later. */
  startCopy(name: string): RunningFeature {
    const feature = new RunningFeature(name, this.#partsOf(name), undefined);
    this.#record(feature, null);
    return feature;
  }

  #record(feature: RunningFeature, owner: User | null): void {
    feature.recordWith(this.#recorder?.for(feature.name, owner));
  }

  /** Records what goes wrong in a view of the feature. Undefined unless the app is being debugged. */
  errorsOf(feature: string, viewer: Viewer): ViewErrors | undefined {
    return this.#recorder?.errorsOf(feature, viewer);
  }

  /**
   * Passes on the records of all messages and errors that this user may know about, the latest ones first of all.
   * Returns a function that ends it. Does nothing unless the app is being debugged.
   */
  watch(viewer: Viewer, onRecords: (records: readonly DebugRecord[]) => void): () => void {
    const mayUse = (feature: string) => this.isAllowed(feature, viewer.user);
    return this.#recorder?.watch({ viewer, mayUse, knowsUsers: this.#requiresSignIn, onRecords }) ?? (() => {});
  }

  /** What agents can know about the feature. */
  describe(name: string, user: User | null): AgentGuide {
    const isPaged = this.#partsOf(name).storage?.isPaged(user) ?? false;
    const key = `${isPaged ? "paged" : "whole"} ${name}`;
    let guide = this.#guides.get(key);
    if (guide === undefined) this.#guides.set(key, (guide = this.#createGuide(name, isPaged)));
    return guide;
  }

  #createGuide(name: string, isPaged: boolean): AgentGuide {
    const { description, read, readSchema, actions = {} } = this.#partsOf(name);
    const messages = Object.entries(actions).flatMap(([message, parts]) => {
      if (parts.agents === "never") return [];
      try {
        return [guideTo(message, parts)];
      } catch (error) {
        console.warn(`harpy: agents cannot use "${message}" of ${name}: ${(error as Error).message}`);
        return [];
      }
    });
    if (!isPaged) return { description, reading: read === undefined ? null : { input: null }, messages };
    try {
      return { description, reading: { input: describeReading(readSchema) }, messages };
    } catch (error) {
      console.warn(`harpy: agents cannot read ${name}: ${(error as Error).message}`);
      return { description, reading: null, messages };
    }
  }

  /** Starts a feature that is dropped once nobody has used it for a while. */
  #startPersonal(key: string, name: string, parts: FeatureParts<unknown, Messages>, state: unknown): RunningFeature {
    const log = this.#logs.get(key) ?? new SubmissionLog();
    this.#logs.set(key, log);
    let expiry: Timer | undefined;
    const drop = () => {
      this.#running.delete(key);
      feature.disconnect();
      if (log.isEmpty) this.#logs.delete(key);
    };
    const onUse = (users: number) => {
      clearTimeout(expiry);
      if (users > 0) return;
      expiry = setTimeout(drop, this.#keepStateFor);
      expiry.unref();
    };
    const feature = new RunningFeature(name, parts, state, log, onUse);
    onUse(0);
    return feature;
  }

  #find(name: string): FeatureDefinition<any> | undefined {
    return this.#definitions.get(name) ?? this.#included.get(name);
  }

  #partsOf(name: string): FeatureParts<any, Messages> {
    let parts = this.#parts.get(name);
    if (parts === undefined) {
      const definition = this.#find(name);
      if (definition?.create === undefined) throw new Error(`Feature "${name}" does not exist here`);
      parts = this.#scope.run(definition.create);
      if (definition.place === "background" || definition.place === "page") requireNoUsers(name, parts);
      this.#parts.set(name, parts);
    }
    return parts;
  }
}

function isPersonal({ state, storage }: FeatureParts<any, Messages>): boolean {
  return storage?.isPersonal ?? typeof state === "function";
}

/** Says what a list cannot do if only some of its items are loaded. */
function requirePaged(name: string, place: Place, { needsAllItems = [] }: FeatureParts<any, Messages>): void {
  const problem = "loads its items page by page, because its repository has `count`";
  if (place === "both") {
    throw new Error(`"${name}" ${problem}. \`runOn.both\` needs all of them in the browser, so use \`runOn.server\``);
  }
  if (needsAllItems.length > 0) {
    throw new Error(
      `"${name}" ${problem}, but ${needsAllItems.join(" and ")} needs all of them. ` +
        "Check such a rule in `save` with `throw new Refused(...)`, and change many items in `after`, with the database",
    );
  }
}

const isInBrowser = (place: Place) => place !== "server";
const isOnServer = (place: Place) => place === "server" || place === "both";

/** A view runs wherever its feature does, and can only show a state that is there too. */
function requireSamePlace({ name, place }: FeatureDefinition<any>, followed: FeatureDefinition<any>): void {
  if (isInBrowser(place) && !isInBrowser(followed.place)) {
    throw new Error(
      `"${name}" cannot follow "${followed.name}", which runs on the server only, where its state stays. ` +
        `Use runOn.both for "${followed.name}", or runOn.server for "${name}"`,
    );
  }
  if (isOnServer(place) && !isOnServer(followed.place)) {
    throw new Error(
      `"${name}" cannot follow "${followed.name}", which runs in the browser only. ` +
        `The server shows "${name}" too, and has no such state. Leave out runOn for "${name}", or use runOn.both for "${followed.name}"`,
    );
  }
}

/** Whoever has the page can change what runs in it, so a check there would only look like one. */
function requireNoUsers(name: string, parts: FeatureParts<any, Messages>): void {
  const checks = [parts, ...Object.values(parts.actions ?? {})].some(({ authorize }) => authorize !== undefined);
  if (checks || isPersonal(parts)) {
    throw new Error(
      `"${name}" runs in the browser, which knows no users. \`authorize\` and data for each user need runOn.server or runOn.both`,
    );
  }
}
