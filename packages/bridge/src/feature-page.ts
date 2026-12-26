import { DomApplier, EarlyScreen } from "@harpy/dom";
import type {
  AgentGuide, AuthorityMessage, DebugRecord, Forbidden, HostMessage, NamedMessage, Outcome, PageMessage, Sender, StateAnswer, StateRequest,
} from "@harpy/protocol";
import { Approvals } from "./approvals.ts";
import { BrowserAgents, type PageAccess } from "./browser-agents.ts";
import type { FeatureDefinition } from "./feature.ts";
import { PendingCalls } from "./calls.ts";
import { FrameGate } from "./frame-gate.ts";
import { connectLocally } from "./local-features.ts";
import type { Recorder } from "./recorder.ts";
import { connectServer } from "./server-connection.ts";
import { currentGroup } from "./batch.ts";
import { reloads } from "./reloads.ts";
import { PROBLEMS } from "./state-copy.ts";
import { workerLimit } from "./worker-limit.ts";

/** The page's end of a line to features that run somewhere else. */
export interface Connection {
  send(message: PageMessage): void;
  /** Whether the far end knows who is at this page. */
  readonly isSignedIn?: boolean;
}

export interface MountOptions {
  /**
   * Shows what the feature looked like at the last visit until it has loaded. The screen is
   * kept in this browser, where everyone who uses it can see it. Screens of server features
   * are never kept while somebody is signed in.
   */
  readonly showLastScreen?: boolean;
}

export interface ConnectionEvents {
  receive(message: HostMessage): void;
  /** The far end forgot this page, so its views have to start again. */
  restart(): void;
  setOnline(online: boolean): void;
  /** Somebody else signed in, or the person's rights changed. */
  reload(): void;
}

const WAITING_AFTER_MS = 200;
const SERVER = "server";
const PERSON: Sender = { kind: "person", user: null };
/** WebMCP does not say which agent is calling. */
const BROWSER_AGENT: Sender = { kind: "agent", name: "Browser agent", user: null };

/** What the page waits for from one place where features run. */
class Waiting {
  readonly outcomes = new PendingCalls<Outcome>();
  readonly guides = new PendingCalls<AgentGuide | undefined>();
  readonly readings = new PendingCalls<string>();

  giveUp(): void {
    this.outcomes.settleAll({
      status: "failed", reason: "The connection was lost, so it is unknown whether the message arrived",
    });
    this.guides.settleAll(undefined);
    this.readings.settleAll("null");
  }
}

interface MountedView {
  readonly feature: string;
  readonly connection: Connection;
  readonly container: Element;
  applier: DomApplier;
  waiting: ReturnType<typeof setTimeout> | undefined;
  readonly earlyScreen: EarlyScreen;
  /** Whether it belongs to some pages only. */
  readonly hasRoute: boolean;
  /** Called once it shows, or once it is clear that the person may not see it. */
  onShown: (() => void) | null;
}

/** A feature that views in other places follow. */
interface FollowedElsewhere {
  /** The places of those views. */
  readonly followers: Set<string>;
  /** The last answer from where it runs, for those that join later. */
  last: StateAnswer | null;
}

/** Removes a feature. With `leavesContent`, the next one replaces what it shows. */
export type Unmount = (options?: { readonly leavesContent: boolean }) => void;

/** The title of the page itself, when the server has put that of a feature in its place. */
const PAGE_TITLE = "data-harpy-title";

/**
 * Shows features in the page and carries messages between the places they run in.
 * `serveApp` leaves this file out of apps without features.
 */
export class FeaturePage {
  readonly #views = new Map<number, MountedView>();
  readonly #localFeatures = new Map<string, FeatureDefinition<any>>();
  readonly #connections = new Map<string, Connection>();
  /** Where each feature lives, so that messages can reach it by name. */
  readonly #homes = new Map<string, string>();
  readonly #waiting = new Map<string, Waiting>();
  /** Features that also run on the server, which decides about their state. */
  readonly #shared = new Set<string>();
  /** The ones out of these whose state has arrived. */
  readonly #received = new Set<string>();
  readonly #followed = new Map<string, FollowedElsewhere>();
  readonly #gate = new FrameGate();
  readonly #approvals = new Approvals();
  readonly #agents = new BrowserAgents();
  readonly #recorder: Recorder | undefined;
  /** The debugging view, while it is open. */
  #watcher: ((records: readonly DebugRecord[]) => void) | null = null;
  /** Containers that still have the content of a feature that is gone. */
  readonly #left = new Set<Element>();
  /** The last request for another address that was carried out, by the place it came from. */
  readonly #navigates = new Map<string, number>();
  readonly #titles = new Map<number, string>();
  readonly #pageTitle = document.querySelector("title")?.getAttribute(PAGE_TITLE) ?? document.title;
  /** What a feature has put as the title, or null while the title is up to the page. */
  #featureTitle = document.querySelector(`title[${PAGE_TITLE}]`) === null ? null : document.title;
  #url = location.href;
  #nextView = 1;
  #nextWorker = 0;

  /** `recorder` is there while the app is being debugged. */
  constructor(recorder?: Recorder) {
    this.#recorder = recorder;
    // The last moment that every browser reports, also when a phone closes the page later.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") for (const view of this.#views.values()) this.#keepScreen(view);
    });
  }

  mount(feature: FeatureDefinition<any>, container: Element, { showLastScreen = false }: MountOptions, onShown: () => void = () => {}): Unmount {
    const id = this.#nextView++;
    const earlyScreen = new EarlyScreen(container, `${feature.name}#${container.id}`, showLastScreen || reloads?.hasReloaded === true);
    // Before anything else, because loading the feature can take a while.
    const replacesOther = this.#left.delete(container);
    earlyScreen.show(replacesOther);
    if (!showLastScreen && reloads?.hasReloaded) earlyScreen.forget();
    const connection = this.#connectionTo(feature);
    const view: MountedView = {
      feature: feature.name, connection, container, applier: this.#createApplier(id, connection, container), waiting: undefined,
      earlyScreen, hasRoute: feature.path !== undefined, onShown,
    };
    this.#views.set(id, view);
    if (replacesOther) this.#startWaiting(view);
    connection.send({ kind: "start", view: id, feature: feature.name, url: this.#url });
    const endOffer = this.#agents.offer(feature.name, this.#accessTo(feature.name, connection));
    return ({ leavesContent } = { leavesContent: false }) => {
      if (!this.#views.delete(id)) return;
      endOffer();
      this.#keepScreen(view);
      this.#clear(view, leavesContent);
      this.#titles.delete(id);
      // The next feature may have a title too.
      if (!leavesContent) this.#showTitle();
      connection.send({ kind: "stop", view: id });
    };
  }

  /** Tells the features that the page has another address. Resolves once those that belong to it show that. */
  async visit(url: string): Promise<void> {
    if (url === this.#url) return;
    this.#url = url;
    const { pathname } = new URL(url);
    const views = [...this.#views.values()];
    for (const { earlyScreen } of views) earlyScreen.moveTo(pathname);
    await Promise.all(Array.from(this.#connections, ([home, connection]) => {
      const isDone = this.#tellAddress(home, connection);
      return views.some(view => view.connection === connection && view.hasRoute) ? isDone : undefined;
    }));
  }

  #tellAddress(home: string, connection: Connection): Promise<Outcome> {
    return new Promise(resolve => connection.send({
      kind: "navigated", call: this.#waitingFor(home).outcomes.open(resolve), url: this.#url, navigate: this.#navigates.get(home) ?? 0,
    }));
  }

  /** Takes note of features before anything uses them, because a view in the background may follow one that runs here. */
  include(features: readonly FeatureDefinition<any>[]): void {
    for (const feature of features) if (feature.place === "page") this.#localFeatures.set(feature.name, feature);
  }

  /** Loads the state of a feature that may show soon. */
  prepare(feature: FeatureDefinition<any>): void {
    this.#connectionTo(feature).send({ kind: "prepare", feature: feature.name });
  }

  send(feature: FeatureDefinition<any>, message: NamedMessage): Promise<Outcome> {
    this.#connectionTo(feature);
    const group = currentGroup();
    group?.join(this, () => this.#gate.expect(group.id, null), () => this.#gate.arrive(group.id));
    return new Promise(resolve => this.#deliver(feature.name, PERSON, [message], resolve, group?.id));
  }

  /** Passes on a record of every message and every error in a view, wherever it runs, starting with the latest ones. A record can come again with more in it. */
  watch(watcher: (records: readonly DebugRecord[]) => void): () => void {
    this.#watcher = watcher;
    for (const connection of this.#connections.values()) connection.send({ kind: "watch", isWatching: true });
    return () => {
      this.#watcher = null;
      for (const connection of this.#connections.values()) connection.send({ kind: "watch", isWatching: false });
    };
  }

  #accessTo(feature: string, connection: Connection): PageAccess {
    const waiting = this.#waitingFor(this.#homes.get(feature)!);
    return {
      describe: () => new Promise(resolve =>
        connection.send({ kind: "describe", call: waiting.guides.open(resolve), feature })),
      read: input => new Promise(resolve =>
        connection.send({ kind: "read", call: waiting.readings.open(resolve), feature, input })),
      send: message => new Promise(resolve => this.#deliver(feature, BROWSER_AGENT, [message], resolve)),
    };
  }

  #deliver(
    feature: string,
    sender: Sender,
    messages: readonly NamedMessage[],
    settle: (outcome: Outcome) => void,
    batch?: string,
  ): void {
    const home = this.#homes.get(feature) ?? "";
    const connection = this.#connections.get(home);
    if (connection === undefined) {
      return settle({ status: "failed", reason: `Feature "${feature}" is not part of this page` });
    }
    const call = this.#waitingFor(home).outcomes.open(outcome => {
      if (outcome.status !== "done") {
        console.warn(`harpy: ${feature} ${outcome.status} ${messages.map(({ name }) => name).join(", ")}: ${outcome.reason}`);
      }
      settle(outcome);
    });
    if (batch !== undefined) this.#gate.expect(batch, feature);
    connection.send({ kind: "deliver", call, feature, sender, messages, batch });
  }

  #waitingFor(home: string): Waiting {
    let waiting = this.#waiting.get(home);
    if (waiting === undefined) this.#waiting.set(home, (waiting = new Waiting()));
    return waiting;
  }

  #createApplier(id: number, connection: Connection, container: Element): DomApplier {
    const applier: DomApplier = new DomApplier(container, message => {
      const view = this.#views.get(id);
      // After a restart, the old screen stays until the new one is there.
      if (view?.applier !== applier) return;
      this.#startWaiting(view);
      connection.send({ kind: "event", view: id, message });
    });
    return applier;
  }

  #receive(home: string, message: HostMessage): void {
    switch (message.kind) {
      case "commit":
      case "seen": {
        const view = this.#views.get(message.view);
        if (view === undefined) return;
        const { applier } = view;
        return this.#gate.pass(view.feature, () => {
          // The view can be gone or started again by the time a held update is shown.
          if (this.#views.get(message.view)?.applier !== applier) return;
          // Without a commit, the feature shows nothing, and then the early screen has to go too.
          const draw = () => { if (message.kind === "commit") applier.apply(message.batch, message.seen); };
          view.earlyScreen.update(draw);
          if (message.seen === applier.sent) this.#stopWaiting(view);
          this.#announce(view);
        });
      }
      case "broken": {
        const view = this.#views.get(message.view);
        if (view === undefined) return;
        return message.reason === "forbidden" ? this.#showForbidden(view) : this.#showNothing(view, "data-harpy-failed");
      }
      case "title":
        if (!this.#views.has(message.view)) return;
        this.#titles.set(message.view, message.title);
        return this.#showTitle();
      case "navigate":
        this.#navigates.set(home, message.number);
        try {
          return navigate(message.url, message.history);
        } finally {
          // Also when nothing changed, because the feature takes no other address until it hears back.
          void this.#tellAddress(home, this.#connections.get(home)!);
        }
      case "send": {
        const { call, feature, sender, messages, batch } = message;
        const settle = (outcome: Outcome) => this.#connections.get(home)?.send({ kind: "outcome", call, outcome });
        return this.#deliver(feature, sender, messages, settle, batch);
      }
      case "openGroup":
        return this.#gate.expect(message.group, message.feature);
      case "closeGroup":
      case "updated":
        return this.#gate.arrive(message.group);
      case "outcome":
        return this.#waitingFor(home).outcomes.settle(message.call, message.outcome);
      case "described":
        return this.#waitingFor(home).guides.settle(message.call, message.guide);
      case "reading":
        return this.#waitingFor(home).readings.settle(message.call, message.json);
      case "ask": {
        const { question, request } = message;
        return this.#approvals.ask({
          key: `${home}/${question}`,
          request,
          answer: answer => this.#connections.get(home)?.send({ kind: "answer", question, answer }),
        });
      }
      case "withdraw":
        return this.#approvals.withdraw(key => key === `${home}/${message.question}`);
      case "follow":
        this.#shared.add(message.feature);
        return this.#connectionAt(SERVER).send(message);
      case "submit":
        return this.#connectionAt(SERVER).send(message);
      case "forbidden":
        return this.#forbid(message);
      case "reload":
        return location.reload();
      case "snapshot":
        this.#received.add(message.feature);
        return this.#sendHome(message);
      case "applied":
      case "settled":
      case "unavailable":
        return this.#sendHome(message);
      case "followState":
        return this.#followState(home, message);
      case "unfollowState":
        return this.#unfollowState(home, message.feature);
      case "state":
      case "noState":
        return this.#answerFollowers(message);
      case "stateHere":
        if (!this.#homes.has(message.feature)) this.#homes.set(message.feature, home);
        return;
      case "recorded":
        return this.#watcher?.(message.records);
      case "failed":
        console.error(`harpy: ${message.reason}`);
    }
  }

  #sendHome(message: AuthorityMessage | StateRequest): void {
    this.#connections.get(this.#homes.get(message.feature) ?? "")?.send(message);
  }

  /** Answers a place whose view follows a feature: either it runs there too, or its state comes from now on. */
  #followState(follower: string, request: Extract<StateRequest, { kind: "followState" }>): void {
    const { feature } = request;
    const home = this.#homes.get(feature) ?? this.#homeNear(follower, request);
    if (home === null) return this.#sendState(follower, { kind: "noState", feature, reason: "failed", problem: PROBLEMS.unknownOnPage });
    this.#homes.set(feature, home);
    if (home === follower) return this.#connections.get(follower)!.send({ kind: "stateHere", feature });
    let followed = this.#followed.get(feature);
    if (followed === undefined) {
      this.#followed.set(feature, (followed = { followers: new Set(), last: null }));
      this.#connectionAt(home).send(request);
    }
    followed.followers.add(follower);
    if (followed.last !== null) this.#sendState(follower, followed.last);
  }

  /** A feature that nothing has used yet runs next to the first view that follows it if it can, so that its state needs no copy. */
  #homeNear(follower: string, { feature, place }: Extract<StateRequest, { kind: "followState" }>): string | null {
    // The page has the code of a feature that it follows itself, and of those that it was given.
    if (place === "page") return follower === "page" || this.#localFeatures.has(feature) ? "page" : null;
    return follower === "page" ? this.#nextWorkerHome() : follower;
  }

  #unfollowState(follower: string, feature: string): void {
    const followed = this.#followed.get(feature);
    if (followed === undefined || !followed.followers.delete(follower) || followed.followers.size > 0) return;
    this.#followed.delete(feature);
    this.#sendHome({ kind: "unfollowState", feature });
  }

  #answerFollowers(answer: StateAnswer): void {
    const followed = this.#followed.get(answer.feature);
    // The last view that followed it can be gone by now.
    if (followed === undefined) return;
    followed.last = answer;
    for (const follower of followed.followers) this.#sendState(follower, answer);
  }

  #sendState(follower: string, answer: StateAnswer): void {
    const connection = this.#connections.get(follower)!;
    try {
      connection.send(answer);
    } catch {
      // Only plain data can go to a worker.
      connection.send({ kind: "noState", feature: answer.feature, reason: "failed", problem: PROBLEMS.notPlainData });
    }
  }

  #forbid(message: Forbidden): void {
    // A state that the person may not have any more must not stay on the page.
    if (this.#received.has(message.feature)) return location.reload();
    for (const view of this.#views.values()) {
      if (view.feature === message.feature) this.#showForbidden(view);
    }
    if (this.#shared.has(message.feature)) this.#sendHome(message);
  }

  #showForbidden(view: MountedView): void {
    view.earlyScreen.forget();
    this.#showNothing(view, "data-harpy-forbidden");
  }

  /** `reason` is an attribute, so that the app can say something with its styles. */
  #showNothing(view: MountedView, reason: "data-harpy-forbidden" | "data-harpy-failed"): void {
    view.earlyScreen.clear();
    view.container.setAttribute(reason, "");
    this.#stopWaiting(view);
    this.#announce(view);
  }

  #removeReasons({ container }: MountedView): void {
    for (const reason of ["data-harpy-forbidden", "data-harpy-failed"]) container.removeAttribute(reason);
  }

  #announce(view: MountedView): void {
    if (view.onShown === null) return;
    this.#showTitle();
    view.onShown();
    view.onShown = null;
  }

  /** Of several features with a title, the one that came last decides. */
  #showTitle(): void {
    const title = [...this.#titles.values()].at(-1) ?? null;
    // Without features that have a title, the page's own code may have set one.
    if (title === this.#featureTitle) return;
    this.#featureTitle = title;
    document.title = title ?? this.#pageTitle;
  }

  #startWaiting(view: MountedView): void {
    view.waiting ??= setTimeout(() => view.container.setAttribute("data-harpy-waiting", ""), WAITING_AFTER_MS);
  }

  #stopWaiting(view: MountedView): void {
    clearTimeout(view.waiting);
    view.waiting = undefined;
    view.container.removeAttribute("data-harpy-waiting");
  }

  #keepScreen({ feature, connection, earlyScreen }: MountedView): void {
    // It is shown right after and then forgotten.
    if (reloads?.isReloading) return earlyScreen.save(true);
    const server = this.#connections.get(SERVER);
    const comesFromServer = connection === server || this.#shared.has(feature);
    // Somebody else could open the page in this browser next.
    if (comesFromServer && server?.isSignedIn === true) earlyScreen.forget();
    else earlyScreen.save();
  }

  #clear(view: MountedView, leavesContent = false): void {
    this.#stopWaiting(view);
    view.earlyScreen.clear();
    this.#removeReasons(view);
    if (leavesContent) this.#left.add(view.container);
    else view.container.replaceChildren();
  }

  #connectionTo(feature: FeatureDefinition<any>): Connection {
    if (feature.place === "page") this.#localFeatures.set(feature.name, feature);
    const home = this.#homes.get(feature.name) ?? this.#chooseHome(feature);
    this.#homes.set(feature.name, home);
    return this.#connectionAt(home);
  }

  #connectionAt(home: string): Connection {
    let connection = this.#connections.get(home);
    if (connection === undefined) {
      connection = this.#connect(home, this.#eventsFor(home));
      this.#connections.set(home, connection);
      if (this.#watcher !== null) connection.send({ kind: "watch", isWatching: true });
    }
    return connection;
  }

  #chooseHome({ place }: FeatureDefinition<any>): string {
    return place === "page" || place === "server" ? place : this.#nextWorkerHome();
  }

  #nextWorkerHome(): string {
    return `worker ${this.#nextWorker++ % workerLimit()}`;
  }

  #connect(home: string, events: ConnectionEvents): Connection {
    switch (home) {
      case "page":
        return connectLocally(this.#localFeatures, events, this.#recorder);
      case SERVER:
        return connectServer(events);
      default:
        return connectWorker(events);
    }
  }

  #eventsFor(home: string): ConnectionEvents {
    const views = () => {
      const connection = this.#connections.get(home);
      return [...this.#views].filter(([, view]) => view.connection === connection);
    };
    const needsHome = (view: MountedView) => home === SERVER && this.#shared.has(view.feature);
    return {
      receive: message => this.#receive(home, message),
      reload: () => location.reload(),
      setOnline: online => {
        for (const view of this.#views.values()) {
          if (view.connection === this.#connections.get(home) || needsHome(view)) {
            view.container.toggleAttribute("data-harpy-offline", !online);
          }
        }
      },
      restart: () => {
        this.#waitingFor(home).giveUp();
        this.#navigates.delete(home);
        this.#approvals.withdraw(key => key.startsWith(`${home}/`));
        for (const [id, view] of views()) {
          this.#stopWaiting(view);
          this.#removeReasons(view);
          view.earlyScreen.keep();
          view.applier = this.#createApplier(id, view.connection, view.container);
          view.connection.send({ kind: "start", view: id, feature: view.feature, url: this.#url });
        }
        if (home !== SERVER) return;
        if (this.#watcher !== null) this.#connections.get(SERVER)?.send({ kind: "watch", isWatching: true });
        for (const feature of this.#shared) {
          this.#connections.get(this.#homes.get(feature)!)?.send({ kind: "forgotten", feature });
        }
      },
    };
  }
}

function navigate(to: string, history: "auto" | "push" | "replace"): void {
  const url = new URL(to, location.href);
  // Such as `javascript:`, which could come from what somebody typed.
  if (!/^https?:$/.test(url.protocol)) throw new Error(`Cannot navigate to "${to}"`);
  // It rejects when another navigation comes in between, which is nobody's mistake.
  if (globalThis.navigation !== undefined) void navigation.navigate(url.href, { history }).finished?.catch(() => {});
  else if (history === "replace") location.replace(url);
  else location.assign(url);
}

function connectWorker(events: ConnectionEvents): Connection {
  const worker = new Worker("/harpy/worker.js", { type: "module" });
  reloads?.include(worker);
  worker.onmessage = ({ data }) => events.receive(data as HostMessage);
  return { send: message => worker.postMessage(message) };
}
