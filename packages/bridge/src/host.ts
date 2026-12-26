import { render, type View } from "@harpy/jsx";
import type {
  AgentGuide, Answer, ApprovalRequest, EventMessage, HostMessage, MessageRecord, NamedMessage, Outcome, PageMessage, Sender, StateAnswer, User,
} from "@harpy/protocol";
import { applyUpdates, createState, effect, onSettled, Scope, untracked } from "@harpy/reactive";
import type { FeatureDefinition, Follows, Messages, Navigate, Send, SendWithin } from "./feature.ts";
import type { BrowserCopy } from "./browser-copy.ts";
import { PendingCalls } from "./calls.ts";
import type { FeatureStore } from "./feature-store.ts";
import type { ViewErrors } from "./view-errors.ts";
import type { RunningFeature, Surroundings } from "./running-feature.ts";
import { continueGroup, currentGroup } from "./batch.ts";
import { Hold } from "./hold.ts";
import { readFor } from "./reading.ts";
import { noRight } from "./messages.ts";
import { mapValues } from "./records.ts";
import { NoState, PROBLEMS, StateCopy, type Followed } from "./state-copy.ts";
import { viewToolsFor } from "./view-tools.ts";

interface RunningView {
  readonly feature: string;
  readonly view: View;
  readonly endUse: () => void;
  /** Gives back the states of the features that it follows. */
  readonly endFollowing: () => void;
  readonly hold: Hold;
  /** Only while the app is being debugged. */
  readonly errors: ViewErrors | undefined;
  /** The last event handled, and the last one the page was told about. -1 before it heard anything. */
  handled: number;
  reported: number;
}

const PERSON: Sender = { kind: "person", user: null };
const NOTHING_TO_USE: AgentGuide = { description: undefined, reading: null, messages: [] };
const NOTHING_TO_END = (): void => {};
/** Shorter than the minute after which agents usually give up on a call. */
const WAIT_FOR_PERSON_MS = 50_000;

/** To a server, whatever happens in a page comes from its person. */
function asPerson(sender: Sender): Sender {
  return sender.kind === "feature" ? PERSON : sender;
}

/** Gives a feature its browser copy, if the server decides about its state. */
export type FindCopy = (feature: string) => BrowserCopy | null;

export interface HostOptions {
  readonly findCopy?: FindCopy;
  /** Who signed in at the page. Only a server knows. */
  readonly user?: User | null;
  /** Where it runs. Without it, on a server, which keeps its states to itself. */
  readonly place?: MessageRecord["place"];
}

/** The states that a view follows. `end` gives them back, also before they are there. */
interface Following {
  readonly sources: Promise<Readonly<Record<string, Followed>>>;
  readonly end: () => void;
}

/**
 * Shows features to one page and carries messages to them. The same class works
 * in the page, in a worker and on a server, where every page has a host of its own.
 */
export class FeatureHost implements Surroundings {
  readonly #store: FeatureStore;
  readonly #post: (message: HostMessage) => void;
  readonly #report: (error: unknown) => void;
  readonly #findCopy: FindCopy;
  readonly #place: MessageRecord["place"];
  readonly #views = new Map<number, RunningView>();
  /** Views that wait for a state, with what ends the wait for those that they follow. */
  readonly #starting = new Map<number, () => void>();
  readonly #following = new Map<string, () => void>();
  /** The states of features in other places that views here follow. */
  readonly #copies = new Map<string, StateCopy>();
  /** The features here whose state goes to views in other places, with what ends that. */
  readonly #telling = new Map<string, () => void>();
  readonly #calls = new PendingCalls<Outcome>();
  readonly #questions = new PendingCalls<Answer>();
  /** Whether the features this page asked for were allowed when it did. */
  readonly #rights = new Map<string, boolean>();
  #stopWatching: () => void = () => {};
  /** The address of the page. Known before the first view starts. */
  readonly #address = createState("");
  /** How often the views asked for another address. */
  #navigates = 0;
  #user: User | null;
  #isDisposed = false;

  constructor(
    store: FeatureStore,
    post: (message: HostMessage) => void,
    report: (error: unknown) => void,
    { findCopy = () => null, user = null, place = "server" }: HostOptions = {},
  ) {
    this.#store = store;
    this.#post = post;
    this.#report = report;
    this.#findCopy = findCopy;
    this.#place = place;
    this.#user = user;
  }

  /** Handles one message completely, including the updates it causes. */
  receive(message: PageMessage): void {
    this.#attempt(() => this.#handle(message));
    this.#attempt(applyUpdates);
    if (message.kind === "event") this.#reportSeen(message.view);
    if (message.kind === "navigated") void this.#confirmShown(message.call);
  }

  /** Tells the page once all views show its address. */
  async #confirmShown(call: number): Promise<void> {
    const waiting = [...this.#views.values()].flatMap(({ hold }) => hold.whenReleased ?? []);
    if (waiting.length > 0) await Promise.all(waiting);
    this.#post({ kind: "outcome", call, outcome: { status: "done" } });
  }

  get user(): User | null {
    return this.#user;
  }

  /** Takes over what changed about the person, who must be the same one. Tells the page if it gained or lost a feature. */
  updateUser(user: User): void {
    this.#user = user;
    const changed = [...this.#rights].some(([feature, allowed]) => this.#store.isAllowed(feature, user) !== allowed);
    if (changed) this.#post({ kind: "reload" });
  }

  /** Whether the page has the feature open, here or as a copy of its own. */
  shows(feature: string): boolean {
    return this.#following.has(feature) || [...this.#views.values()].some(view => view.feature === feature);
  }

  /** Asks the person at the page. Nothing but a clear yes counts as one. */
  ask(request: ApprovalRequest, signal?: AbortSignal): Promise<Answer> {
    return new Promise(resolve => {
      const withdraw = () => {
        this.#post({ kind: "withdraw", question });
        this.#questions.settle(question, "unanswered");
      };
      const timer = setTimeout(withdraw, WAIT_FOR_PERSON_MS);
      const question = this.#questions.open(answer => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", withdraw);
        resolve(answer);
      });
      signal?.addEventListener("abort", withdraw);
      this.#post({ kind: "ask", question, request });
    });
  }

  dispose(): void {
    this.#isDisposed = true;
    this.#stopWatching();
    this.#questions.settleAll("unanswered");
    for (const id of this.#views.keys()) this.#attempt(() => this.#endView(id));
    for (const end of [...this.#following.values(), ...this.#starting.values(), ...this.#telling.values()]) end();
    this.#starting.clear();
    this.#following.clear();
    this.#telling.clear();
  }

  #attempt(action: () => void, onError = this.#report): void {
    try {
      action();
    } catch (error) {
      onError(error);
    }
  }

  #handle(message: PageMessage): void {
    switch (message.kind) {
      case "navigated":
        // Otherwise a text field that is in the address would lose what was typed since.
        if (message.navigate === this.#navigates) this.#address.set(message.url);
        return;
      case "start":
        this.#address.set(message.url);
        return this.#prepareView(message.view, message.feature);
      case "stop":
        this.#starting.get(message.view)?.();
        this.#starting.delete(message.view);
        this.#endView(message.view);
        return;
      case "prepare":
        if (!this.#isAllowed(message.feature)) return;
        this.#open(message.feature, () => {});
        return this.#prepareFollowed(message.feature);
      case "event":
        return this.#dispatch(message.view, message.message);
      case "deliver":
        void this.#deliver(message);
        return;
      case "outcome":
        return this.#calls.settle(message.call, message.outcome);
      case "answer":
        return this.#questions.settle(message.question, message.answer);
      case "describe":
        return this.#post({ kind: "described", call: message.call, guide: this.#guideTo(message.feature) });
      case "read":
        if (!this.#isAllowed(message.feature)) return this.#post({ kind: "reading", call: message.call, json: "null" });
        return this.#open(message.feature, feature =>
          void readFor(feature, message.input, this.#report).then(json => this.#post({ kind: "reading", call: message.call, json })));
      case "watch":
        this.#stopWatching();
        this.#stopWatching = message.isWatching
          ? this.#store.watch(this, records => this.#post({ kind: "recorded", records }))
          : () => {};
        return;
      case "follow":
        return this.#follow(message.feature, message.submitted);
      case "submit":
        void this.#submit(message);
        return;
      case "followState":
        return this.#tell(message.feature);
      case "unfollowState":
        this.#telling.get(message.feature)?.();
        this.#telling.delete(message.feature);
        return;
      case "state":
        return this.#copies.get(message.feature)?.receive(message.state);
      case "stateHere":
        return this.#copies.get(message.feature)?.readFrom(this.#openHere(message.feature).then(requireWhole));
      case "noState":
        return this.#copies.get(message.feature)?.fail(new NoState(message.reason === "failed" ? message.problem : null));
      case "snapshot":
      case "applied":
      case "settled":
      case "unavailable":
      case "forbidden":
      case "forgotten":
        return this.#findCopy(message.feature)?.receive(message);
    }
  }

  #prepareView(id: number, feature: string): void {
    if (this.#views.has(id) || this.#starting.has(id)) throw new Error(`View ${id} is already running`);
    if (!this.#claim(feature)) return;
    this.#starting.set(id, NOTHING_TO_END);
    const fail = (error: unknown) => {
      this.#starting.delete(id);
      this.#store.errorsOf(feature, this)?.failedToStart(error);
      this.#post({ kind: "broken", view: id, reason: "failed" });
    };
    this.#open(feature, running => {
      const follows = this.#store.followedBy(feature);
      if (follows !== undefined) return this.#startFollowing(id, running, follows, fail);
      if (this.#starting.delete(id)) this.#startView(id, running);
    }, fail);
  }

  /** Starts a view once the states of the features that it follows are there. */
  #startFollowing(id: number, feature: RunningFeature, follows: Follows, onFailure: (error: unknown) => void): void {
    if (!this.#starting.has(id)) return;
    const { sources, end } = this.#followAll(feature.name, follows);
    this.#starting.set(id, end);
    const fail = (error: unknown) => {
      end();
      if (error instanceof NoState) return this.#post({ kind: "broken", view: id, reason: "forbidden" });
      onFailure(error);
      this.#report(error);
    };
    void sources.then(followed => {
      // The page can have left in the meantime.
      if (!this.#starting.delete(id)) return end();
      this.#attempt(() => this.#startView(id, feature, followed, end), fail);
      this.#attempt(applyUpdates);
    }, error => {
      if (this.#starting.delete(id)) fail(error);
    });
  }

  /** Loads the states that the views of a feature follow. They stay loaded where they run, also when nobody follows them yet. */
  #prepareFollowed(feature: string): void {
    const follows = this.#store.followedBy(feature);
    if (follows === undefined) return;
    const { sources, end } = this.#followAll(feature, follows);
    // If one of them cannot be followed, the view says so when it starts.
    void sources.then(end, end);
  }

  /** Asks for the state of every feature that the views of `follower` show too. */
  #followAll(follower: string, follows: Follows): Following {
    const ends: (() => void)[] = [];
    let hasEnded = false;
    const keep = (end: () => void) => void (hasEnded ? end() : ends.push(end));
    const sources = Object.entries(follows).map(async ([as, followed]) => {
      try {
        const source = await this.#findFollowed(followed, keep);
        keep(source.use());
        return [as, source] as const;
      } catch (error) {
        if (!(error instanceof NoState) || error.problem === null) throw error;
        throw new Error(`"${follower}" cannot follow "${followed.name}", ${error.problem}`);
      }
    });
    return {
      sources: Promise.all(sources).then(Object.fromEntries),
      end: () => {
        hasEnded = true;
        for (const end of ends.splice(0)) end();
      },
    };
  }

  /** Finds where to read the state of a feature that a view here follows. `keep` gets what ends the wait for it. */
  #findFollowed(followed: FeatureDefinition<any>, keep: (end: () => void) => void): Promise<Followed> {
    const { name, place } = followed;
    if (this.#place === "server") {
      // Messages for it go through the page, which may never have met it.
      if (!this.#rights.has(name)) this.#post({ kind: "stateHere", feature: name });
      return this.#openHere(name);
    }
    // In a browser, only the page knows which feature runs where.
    let copy = this.#copies.get(name);
    if (copy === undefined) {
      this.#store.include(followed);
      copy = new StateCopy(() => {
        this.#copies.delete(name);
        this.#post({ kind: "unfollowState", feature: name });
      });
      this.#copies.set(name, copy);
      this.#post({ kind: "followState", feature: name, place: place === "page" ? "page" : "background" });
    }
    keep(copy.use());
    return copy.source;
  }

  /** Opens a feature that runs here for a view that follows it, if the person may use it. */
  #openHere(name: string): Promise<RunningFeature> {
    return new Promise((resolve, reject) => {
      const forbid = () => reject(new NoState());
      if (!this.#mayUse(name)) return forbid();
      this.#open(name, resolve, () => reject(new NoState(PROBLEMS.failedToStart)), forbid);
    });
  }

  /** Sends the state of a feature here to the views in other places that follow it, now and after every change. */
  #tell(name: string): void {
    if (this.#place === "server") throw new Error(`The state of "${name}" is not for the page to see`);
    this.#telling.get(name)?.();
    const scope = new Scope(null);
    let endUse = NOTHING_TO_END;
    const stop = () => {
      scope.dispose();
      endUse();
    };
    this.#telling.set(name, stop);
    const answer = (message: StateAnswer) => {
      if (this.#telling.get(name) === stop) this.#post(message);
    };
    const refuse = (problem: string) => answer({ kind: "noState", feature: name, reason: "failed", problem });
    this.#open(name, feature => {
      if (this.#telling.get(name) !== stop) return;
      if (feature.isPaged) return refuse(PROBLEMS.paged);
      endUse = feature.use();
      scope.run(() => effect(() => {
        const state = feature.state();
        untracked(() => {
          try {
            answer({ kind: "state", feature: name, state });
          } catch {
            // Only plain data can leave a worker.
            refuse(PROBLEMS.notPlainData);
          }
        });
      }));
    }, () => refuse(PROBLEMS.failedToStart), () => answer({ kind: "noState", feature: name, reason: "forbidden" }));
  }

  #isAllowed(feature: string): boolean {
    return this.#store.isAllowed(feature, this.#user);
  }

  /** Remembers whether the person may use a feature that the page shows. */
  #mayUse(feature: string): boolean {
    const allowed = this.#isAllowed(feature);
    this.#rights.set(feature, allowed);
    return allowed;
  }

  /** Tells the page if it may not show a feature. */
  #claim(feature: string): boolean {
    const allowed = this.#mayUse(feature);
    if (!allowed) this.#post({ kind: "forbidden", feature });
    return allowed;
  }

  #guideTo(feature: string): AgentGuide {
    return this.#isAllowed(feature) ? this.#store.describe(feature, this.#user) : NOTHING_TO_USE;
  }

  /**
   * Acts at once, unless the state still has to be loaded or come from the server. The right to it was checked before,
   * but only the server knows about a feature that runs there too, and `onForbidden` hears its no.
   */
  #open(
    name: string, action: (feature: RunningFeature) => void, onFailure: (error: unknown) => void = () => {}, onForbidden = NOTHING_TO_END,
  ): void {
    const fail = (error: unknown) => {
      if (!this.#isDisposed) onFailure(error);
      this.#report(error);
    };
    const act = (feature: RunningFeature) => {
      if (this.#isDisposed) return;
      this.#attempt(() => action(feature), fail);
      this.#attempt(applyUpdates);
    };
    const copy = this.#findCopy(name);
    if (copy !== null) return void copy.whenReady().then(isAllowed => (isAllowed ? act(copy.feature) : onForbidden()), fail);
    this.#attempt(() => {
      const feature = this.#store.open(name, this.#user);
      if (feature instanceof Promise) feature.then(act, fail);
      else action(feature);
    }, fail);
  }

  #endView(id: number): void {
    const running = this.#views.get(id);
    this.#views.delete(id);
    running?.endUse();
    running?.view.dispose();
    running?.endFollowing();
    running?.hold.release();
  }

  #startView(id: number, feature: RunningFeature, sources?: Readonly<Record<string, Followed>>, endFollowing = NOTHING_TO_END): void {
    const { name, parts } = feature;
    const hold = new Hold(() => this.#attempt(applyUpdates));
    const state = feature.liveState(hold.until);
    const followed = sources && mapValues(sources, source => source.liveState(hold.until));
    const { title } = parts;
    const send = this.#sendWithin(name);
    const errors = this.#store.errorsOf(name, this);
    let running: RunningView | null = null;
    const start = () => render(
      () => {
        const tools = viewToolsFor(parts, { state, followed, address: this.#address, send, navigate: this.#navigate });
        if (title !== undefined) {
          effect(() => {
            const text = typeof title === "function" ? title(tools) : title;
            hold.run(() => this.#post({ kind: "title", view: id, title: text }));
          });
        }
        return parts.render?.(tools);
      },
      batch => {
        const seen = running?.handled ?? 0;
        if (running !== null) running.reported = seen;
        this.#post({ kind: "commit", view: id, seen, batch });
      },
      hold.run,
    );
    const view = errors === undefined ? start() : errors.watchView(start);
    running = { feature: name, view, errors, endUse: feature.use(), endFollowing, hold, handled: 0, reported: -1 };
    this.#views.set(id, running);
    // A view without content has nothing to commit, but the page has to know that it is there.
    onSettled(() => this.#reportSeen(id));
  }

  readonly #navigate: Navigate = (url, { history = "auto" } = {}) => 
    this.#post({ kind: "navigate", number: ++this.#navigates, url, history });

  #dispatch(id: number, message: EventMessage): void {
    const running = this.#views.get(id);
    // The view can be gone by the time an event arrives.
    if (running === undefined) return;
    running.handled = message.number;
    const { view, errors } = running;
    const handling = errors === undefined ? view.dispatch(message) : errors.watchHandler(() => view.dispatch(message));
    // Without this, a handler that fails after a pause would end the whole server.
    if (handling instanceof Promise) handling.catch(this.#report);
  }

  /** Lets the page know an event was handled even if nothing changed. */
  #reportSeen(id: number): void {
    const running = this.#views.get(id);
    running?.hold.run(() => {
      if (running.reported === running.handled) return;
      running.reported = running.handled;
      this.#post({ kind: "seen", view: id, seen: running.handled });
    });
  }

  async #deliver({ call, feature, sender, messages, batch }: Extract<PageMessage, { kind: "deliver" }>): Promise<void> {
    const markShown = this.#announceOnce(batch);
    let performing: Promise<Outcome>;
    continueGroup(batch, () => {
      performing = this.#perform(feature, sender, messages, markShown);
      // Only a state in a database takes a moment to change.
      if (!this.#store.isKept(feature)) markShown();
    });
    const outcome = await performing!;
    markShown();
    this.#post({ kind: "outcome", call, outcome });
  }

  /** Tells the page once that what a message of the group changed has been sent. */
  #announceOnce(group: string | undefined): () => void {
    let isAnnounced = group === undefined;
    return () => {
      if (isAnnounced) return;
      isAnnounced = true;
      this.#attempt(applyUpdates);
      this.#post({ kind: "updated", group: group! });
    };
  }

  /** Sends one of the feature's own messages. */
  async #performOwn(feature: string, message: NamedMessage): Promise<Outcome> {
    const group = currentGroup();
    if (group === null || !this.#store.isKept(feature)) return this.#perform(feature, PERSON, [message]);
    // The change comes after the group was closed, so the page has to know that there is more.
    this.#post({ kind: "openGroup", group: group.id, feature });
    const markShown = this.#announceOnce(group.id);
    const outcome = await this.#perform(feature, PERSON, [message], markShown);
    markShown();
    return outcome;
  }

  #perform(name: string, sender: Sender, messages: readonly NamedMessage[], onApplied?: () => void): Promise<Outcome> {
    return this.#attemptCall(() => {
      const known = this.#identify(sender);
      const copy = this.#findCopy(name);
      if (copy !== null) return copy.send(known, messages, this);
      return this.#withRight(name, feature => feature.perform(known, messages, this, null, onApplied));
    });
  }

  /** What a page says about the user counts for nothing. */
  #identify(sender: Sender): Sender {
    return { ...sender, user: this.#user };
  }

  #withRight(name: string, perform: (feature: RunningFeature) => Promise<Outcome>): Promise<Outcome> {
    if (!this.#isAllowed(name)) return Promise.resolve(noRight(this.#user));
    const feature = this.#store.open(name, this.#user);
    // Without a pause where possible, so that the change belongs to the same update as its cause.
    return feature instanceof Promise ? feature.then(perform) : perform(feature);
  }

  async #attemptCall(perform: () => Promise<Outcome>): Promise<Outcome> {
    try {
      return await perform();
    } catch (error) {
      this.#report(error);
      // Only the place it ran in learns what broke: details could be private.
      return { status: "failed", reason: "The feature failed while handling the message" };
    }
  }

  /** Sends the state to the page's own copy of the feature, and every change from then on. */
  #follow(name: string, submitted: readonly string[]): void {
    this.#requireShared(name);
    if (!this.#claim(name)) return;
    this.#open(name, feature => {
      this.#following.get(name)?.();
      this.#following.set(name, feature.follow((id, messages) => this.#post({ kind: "applied", feature: name, id, messages })));
      const applied = submitted.filter(id => feature.isApplied(id));
      this.#post({ kind: "snapshot", feature: name, state: feature.state(), applied });
    }, error => {
      this.#store.errorsOf(name, this)?.failedToStart(error);
      this.#post({ kind: "unavailable", feature: name });
    });
  }

  async #submit({ feature: name, id, sender, messages }: Extract<PageMessage, { kind: "submit" }>): Promise<void> {
    this.#requireShared(name);
    const known = this.#identify(sender);
    const outcome = await this.#attemptCall(() =>
      this.#withRight(name, feature =>
        feature.submit(id, () => this.#attemptCall(() => feature.perform(known, messages, this, id)))));
    this.#post({ kind: "settled", feature: name, id, outcome });
  }

  /** The state of other server features is not for the page to see. */
  #requireShared(feature: string): void {
    if (!this.#store.isShared(feature)) throw new Error(`Feature "${feature}" does not run in the browser`);
  }

  readonly sendFor = (sender: Sender): Send =>
    (target, name, ...[payload]) =>
      new Promise(resolve => {
        const call = this.#calls.open(resolve);
        this.#post({
          kind: "send", call, feature: target.name, messages: [{ name, payload }],
          // The page does not learn what the server knows about the user.
          sender: { ...asPerson(sender), user: null },
          batch: currentGroup()?.id,
        });
      });

  #sendWithin(feature: string): SendWithin<Messages> {
    const sendToOther = this.sendFor(PERSON);
    const send = (...args: [string, unknown?] | Parameters<Send>) => {
      const group = currentGroup();
      group?.join(
        send,
        () => this.#post({ kind: "openGroup", group: group.id, feature }),
        () => this.#post({ kind: "closeGroup", group: group.id }),
      );
      return typeof args[0] === "string"
        ? this.#performOwn(feature, { name: args[0], payload: args[1] })
        : sendToOther(...(args as Parameters<Send>));
    };
    return send as SendWithin<Messages>;
  }
}

/** Whether two features of a browser share a thread depends on the computer, so a list that could only be followed there is refused everywhere. */
function requireWhole(feature: RunningFeature): RunningFeature {
  if (feature.isPaged) throw new NoState(PROBLEMS.paged);
  return feature;
}
