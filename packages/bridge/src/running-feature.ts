import type { Answer, ApprovalRequest, NamedMessage, Outcome, Sender, User } from "@harpy/protocol";
import { createState, Scope, untracked, type State } from "@harpy/reactive";
import { PagedItems } from "./paged-items.ts";
import { continueGroup, currentGroup } from "./batch.ts";
import { openConnections, type OpenConnections } from "./feature-connection.ts";
import type { AcceptedSocket } from "./accepted-socket.ts";
import type { FeatureParts, Messages, Send } from "./feature.ts";
import type { FeatureRecorder, RecordedRun } from "./recorder.ts";
import { checkPayload, findMessage, isYes, Refused, requireRight } from "./messages.ts";
import type { OnWait } from "./loaded-values.ts";
import type { KeptState, StateRecord } from "./state-storage.ts";
import { sendWithin } from "./send-within.ts";
import { SubmissionLog } from "./submission-log.ts";

type Refusal = Extract<Outcome, { status: "refused" }>;

/** Messages that passed every check, with the state they lead to. */
export interface Prepared {
  readonly status: "ready";
  /** The state they were checked against. Of a long list, only the items they are about. */
  readonly before: unknown;
  readonly state: unknown;
  /** The messages with their payloads as the schemas returned them. */
  readonly messages: readonly NamedMessage[];
  readonly effects: readonly (() => void | Promise<void>)[];
  readonly approval: ApprovalRequest | null;
}

/** What a feature needs from the host that handles a message for it. */
export interface Surroundings {
  sendFor(sender: Sender): Send;
  ask(request: ApprovalRequest): Promise<Answer>;
}

/** Told about every change of state, in order, with the id it was submitted under. */
export type Follower = (id: string | null, messages: readonly NamedMessage[]) => void;

const NOT_APPROVED = {
  denied: "A person did not allow this",
  unanswered: "No person was there to allow this",
} satisfies Record<Exclude<Answer, "allowed">, string>;

/** One feature with its state, wherever it runs. Everything that changes the state goes through here. */
export class RunningFeature {
  readonly name: string;
  readonly parts: FeatureParts<unknown, Messages>;
  readonly state: State<unknown>;
  /** The programs that are connected to it. */
  readonly sockets = new Set<AcceptedSocket>();
  readonly #scope = new Scope(null);
  readonly #followers = new Set<Follower>();
  readonly #log: SubmissionLog;
  readonly #onUse: (users: number) => void;
  #record: StateRecord | null = null;
  #connections: OpenConnections | null = null;
  /** Only while the app is being debugged. */
  #recorder: FeatureRecorder | undefined;
  /** The items, if they are loaded page by page. */
  readonly #paged: PagedItems | null;
  #users = 0;

  constructor(
    name: string,
    parts: FeatureParts<unknown, Messages>,
    state: unknown,
    log = new SubmissionLog(),
    onUse: (users: number) => void = () => {},
  ) {
    this.#log = log;
    this.#onUse = onUse;
    this.name = name;
    this.parts = parts;
    this.state = createState(state);
    this.#paged = state instanceof PagedItems ? state : null;
  }

  /** Shares the state with other servers from now on. */
  async keepIn(kept: KeptState): Promise<void> {
    const feature = this;
    this.#record = kept.follow({
      get state() {
        return untracked(() => feature.state());
      },
      apply: (id, messages) => {
        const before = untracked(() => this.state());
        const next = this.stateAfter(before, messages);
        this.#change(id, next, messages);
        this.#recorder?.addFromOtherServer(id, messages, before, next);
      },
    });
    await this.catchUp();
  }

  /** Takes over what other servers changed. */
  async catchUp(): Promise<void> {
    await this.#record?.catchUp();
  }

  /** Records every message from now on, for the debugging view. */
  recordWith(recorder: FeatureRecorder | undefined): void {
    this.#recorder = recorder;
  }

  get recorder(): FeatureRecorder | undefined {
    return this.#recorder;
  }

  /** Opens the feature's own connections, such as its WebSocket. */
  connect(user: User | null, surroundings: Surroundings, report: (error: unknown) => void): void {
    if (this.parts.connections !== undefined) this.#connections = openConnections(this, user, surroundings, report);
  }

  disconnect(): void {
    this.#connections?.close();
  }

  /** Keeps the state in memory until the returned function is called. */
  use(): () => void {
    this.#onUse(++this.#users);
    let isUsed = true;
    return () => {
      if (isUsed) this.#onUse(--this.#users);
      isUsed = false;
    };
  }

  /**
   * Applies all changes or none, then runs what else the messages do.
   * Calls `onApplied` once the changes show, before it waits for the rest.
   */
  async perform(
    sender: Sender,
    messages: readonly NamedMessage[],
    surroundings: Surroundings,
    id: string | null = null,
    onApplied: () => void = () => {},
  ): Promise<Outcome> {
    // Data that keeps arriving must not keep a state in memory that nobody looks at.
    const endUse = sender.kind === "feature" ? () => {} : this.use();
    const run = this.#recorder?.start(sender, messages, surroundings, id);
    try {
      const outcome = await this.#perform(sender, messages, surroundings, id, onApplied, run);
      run?.finish(outcome);
      return outcome;
    } catch (error) {
      run?.fail(error);
      throw error;
    } finally {
      endUse();
    }
  }

  async #perform(
    sender: Sender,
    messages: readonly NamedMessage[],
    surroundings: Surroundings,
    id: string | null,
    onApplied: () => void,
    run: RecordedRun | undefined,
  ): Promise<Outcome> {
    const record = this.#hasChange(messages) ? this.#record : null;
    if (sender.kind === "agent") {
      // An earlier message can still be on its way to the storage, such as the one that adds what this one changes.
      const state = record === null ? untracked(() => this.state()) : await record.stateFor(messages);
      const refusal = await this.#askFirst(sender, messages, surroundings, state);
      if (refusal !== null) return refusal;
    }
    if (record === null) {
      const prepared = this.prepare(sender, messages, surroundings);
      if (prepared.status === "refused") return prepared;
      const running = this.#carryOut(id, prepared, run);
      onApplied();
      return running;
    }
    const group = currentGroup()?.id;
    let outcome: Outcome | Promise<Outcome> = { status: "done" };
    const adding = record.add(
      id,
      messages,
      state => {
        // Sent again after a lost connection, and another server had already accepted it.
        if (id !== null && this.isApplied(id)) return null;
        const next = this.prepare(sender, messages, surroundings, state);
        if (next.status === "ready") return next;
        outcome = next;
        return null;
      },
      next => continueGroup(group, () => {
        outcome = this.#carryOut(id, next, run);
        onApplied();
      }),
    );
    try {
      await adding;
    } catch (error) {
      // The database has rules too, such as a name that has to be unique.
      return refusal(error, 0);
    }
    return outcome;
  }

  /** Asks a person about messages that need it. The state may have moved on by the time there is an answer. */
  async #askFirst(sender: Sender, messages: readonly NamedMessage[], surroundings: Surroundings, state: unknown): Promise<Refusal | null> {
    const prepared = this.prepare(sender, messages, surroundings, state);
    if (prepared.status === "refused") return prepared;
    if (prepared.approval === null) return null;
    const answer = await surroundings.ask(prepared.approval);
    return answer === "allowed" ? null : { status: "refused", reason: NOT_APPROVED[answer], message: 0 };
  }

  /** Whether the items are loaded page by page, so that there is no state to give to another place. */
  get isPaged(): boolean {
    return this.#paged !== null;
  }

  /** The state as authors read it. `onWait` hears what a view has to wait for. */
  liveState(onWait?: OnWait): (query?: object) => unknown {
    const paged = this.#paged;
    return paged === null ? () => this.state() : query => paged.show(query as Record<string, unknown> | undefined, onWait);
  }

  /** Whether the message does nothing but change the state. */
  #onlyChanges(name: string): boolean {
    const message = this.parts.actions?.[name];
    return message?.change !== undefined && message.run === undefined;
  }

  #hasChange(messages: readonly NamedMessage[]): boolean {
    return messages.some(({ name }) => this.parts.actions?.[name]?.change !== undefined);
  }

  #change(id: string | null, state: unknown, messages: readonly NamedMessage[]): void {
    if (this.#paged === null) this.state.set(state);
    else if (this.#hasChange(messages)) this.#paged.refresh();
    if (id !== null) this.#log.markApplied(id);
    for (const follower of this.#followers) follower(id, messages);
  }

  async #carryOut(id: string | null, prepared: Prepared, run: RecordedRun | undefined): Promise<Outcome> {
    run?.change(prepared.before, prepared.state);
    this.#change(id, prepared.state, prepared.messages);
    try {
      return await this.#runEffects(prepared);
    } finally {
      // They may have changed the database, or stand for something that did.
      if (this.#paged !== null && !prepared.messages.every(({ name }) => this.#onlyChanges(name))) this.#paged.refresh();
    }
  }

  async #runEffects(prepared: Prepared): Promise<Outcome> {
    for (const [index, effect] of prepared.effects.entries()) {
      try {
        const running = this.#scope.run(() => untracked(effect));
        // Not awaiting the others keeps what they update in the same commit.
        if (running instanceof Promise) await running;
      } catch (error) {
        return refusal(error, index);
      }
    }
    return { status: "done" };
  }

  /** Works out what messages would do, without doing it. */
  prepare(
    sender: Sender, messages: readonly NamedMessage[], { sendFor }: Pick<Surroundings, "sendFor">, before = untracked(() => this.state()),
  ): Prepared | Refusal {
    return this.#scope.run(() =>
      untracked(() => {
        const isAgent = sender.kind === "agent";
        const tools = {
          state: this.liveState(), sender, send: sendWithin(this, sendFor(sender)), sockets: this.sockets, ...this.#connections?.tools,
        };
        const checkedMessages: NamedMessage[] = [];
        const effects: Prepared["effects"][number][] = [];
        const actions: ApprovalRequest["actions"][number][] = [];
        let state = before;
        let asksFirst = false;
        for (const [index, { name, payload }] of messages.entries()) {
          try {
            const message = findMessage(this.parts.actions ?? {}, name);
            if (isAgent && message.agents === "never") throw new Refused(`Only people can send "${name}"`);
            const checked = checkPayload(message, payload);
            // A feature may do everything with itself. Rights are about people and their agents.
            requireRight(sender.user, sender.kind === "feature" || message.authorize === undefined || isYes(message.authorize(sender.user, checked)));
            if (message.change) state = message.change(state, checked);
            checkedMessages.push({ name, payload: checked });
            effects.push(() => message.run?.(checked, tools));
            actions.push({ description: message.description, payload: checked });
            asksFirst ||= isAgent && message.agents === "askFirst";
          } catch (error) {
            return refusal(error, index);
          }
        }
        const approval = isAgent && asksFirst ? { feature: this.name, agent: sender.name, actions } : null;
        return { status: "ready", before, state, messages: checkedMessages, effects, approval };
      }),
    );
  }

  /** The state after messages that were checked before. Throws if one of them is refused. */
  stateAfter(state: unknown, checked: readonly NamedMessage[]): unknown {
    return this.#scope.run(() =>
      untracked(() =>
        checked.reduce((current, { name, payload }) => {
          const { change } = findMessage(this.parts.actions ?? {}, name);
          return change ? change(current, payload) : current;
        }, state),
      ),
    );
  }

  /** Performs messages sent under an id chosen by the sender. They are performed once, however often they arrive. */
  submit(id: string, perform: () => Promise<Outcome>): Promise<Outcome> {
    return this.#log.once(id, perform);
  }

  isApplied(id: string): boolean {
    return this.#log.isApplied(id);
  }

  follow(follower: Follower): () => void {
    const endUse = this.use();
    this.#followers.add(follower);
    return () => {
      this.#followers.delete(follower);
      endUse();
    };
  }

  /** The part of the state that agents may see, as JSON. Of a long list, `input` says which part. */
  read(input?: unknown): string | Promise<string> {
    if (this.#paged !== null) return this.#readPage(this.#paged, input);
    return JSON.stringify(this.#scope.run(() => untracked(() => this.parts.read?.(this.state())))) ?? "null";
  }

  async #readPage(paged: PagedItems, input: unknown): Promise<string> {
    const { items, ...rest } = await paged.read(input, this.parts.readSchema);
    return JSON.stringify({ ...rest, items: this.#scope.run(() => untracked(() => this.parts.read?.(items))) });
  }
}

function refusal(error: unknown, message: number): Refusal {
  if (error instanceof Refused) {
    const { message: reason, fieldErrors } = error;
    return { status: "refused", reason, message, ...(fieldErrors === undefined ? {} : { fieldErrors }) };
  }
  throw error;
}
