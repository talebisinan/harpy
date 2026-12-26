import type { AuthorityMessage, FollowerMessage, NamedMessage, Outcome, Sender } from "@harpy/protocol";
import { untracked } from "@harpy/reactive";
import { noRight, Refused } from "./messages.ts";
import type { RunningFeature, Surroundings } from "./running-feature.ts";

interface Submission {
  readonly sender: Sender;
  readonly messages: readonly NamedMessage[];
  /** What to show before the server has decided. Empty once the server's state includes it. */
  shown: readonly NamedMessage[];
  readonly settle: (outcome: Outcome) => void;
}

/**
 * The browser's copy of a feature that also runs on the server. It shows a
 * change at once, and then follows whatever order the server decided.
 */
export class BrowserCopy {
  readonly feature: RunningFeature;
  readonly #post: (message: FollowerMessage) => void;
  readonly #submissions = new Map<string, Submission>();
  /** Settles when the state has arrived for the first time, with false if the person may not have it. */
  #arrival = Promise.withResolvers<boolean>();
  /** The state as the server had it after the last message from there. */
  #decided: unknown;
  #isReady = false;
  #hasFailed = false;
  #isFollowing = false;

  constructor(feature: RunningFeature, post: (message: FollowerMessage) => void) {
    this.feature = feature;
    this.#post = post;
    this.#follow();
  }

  /** Waits for the first state. Asks for it again if that failed before. */
  whenReady(): Promise<boolean> {
    if (this.#hasFailed) {
      this.#hasFailed = false;
      this.#arrival = Promise.withResolvers();
      this.#follow();
    }
    return this.#arrival.promise;
  }

  async send(sender: Sender, messages: readonly NamedMessage[], surroundings: Surroundings): Promise<Outcome> {
    // Without a pause, so that the change belongs to the same update as its cause.
    if (!this.#isReady && !(await this.whenReady())) return noRight(sender.user);
    const id = crypto.randomUUID();
    const run = this.feature.recorder?.start(sender, messages, surroundings, id);
    const prepared = this.feature.prepare(sender, messages, surroundings);
    if (prepared.status === "refused") {
      run?.finish(prepared);
      return prepared;
    }
    return new Promise(resolve => {
      // What a person still has to allow is not shown as if it had happened.
      const shown = prepared.approval === null ? prepared.messages : [];
      const submission = { sender, messages, shown, settle: (outcome: Outcome) => (run?.finish(outcome), resolve(outcome)) };
      this.#submissions.set(id, submission);
      if (shown.length > 0) {
        run?.change(untracked(() => this.feature.state()), prepared.state);
        this.feature.state.set(prepared.state);
      }
      if (this.#isFollowing) this.#submit(id, submission);
    });
  }

  receive(message: AuthorityMessage): void {
    switch (message.kind) {
      case "snapshot":
        this.#decided = message.state;
        this.#isFollowing = true;
        for (const id of message.applied) this.#hide(id);
        this.#show();
        this.#isReady = true;
        this.#arrival.resolve(true);
        // The server knows what it has seen before, so sending all of it again is safe.
        for (const [id, submission] of this.#submissions) this.#submit(id, submission);
        return;
      case "applied":
        if (message.id !== null) this.#hide(message.id);
        try {
          this.#decided = this.feature.stateAfter(this.#decided, message.messages);
        } catch (error) {
          // The two copies disagree, so `change` depends on more than its arguments. The server is right.
          this.#follow();
          throw error;
        }
        return this.#show();
      case "settled":
        return this.#settle(message.id, message.outcome);
      case "forbidden":
        return this.#arrival.resolve(false);
      case "unavailable":
        // One that has a state goes on with it.
        if (this.#isReady) return;
        this.#hasFailed = true;
        // Nobody may be waiting for it, which is no error of its own.
        this.#arrival.promise.catch(() => {});
        return this.#arrival.reject(new Error(`The server could not load "${this.feature.name}"`));
      case "forgotten":
        return this.#follow();
    }
  }

  #follow(): void {
    this.#isFollowing = false;
    this.#post({ kind: "follow", feature: this.feature.name, submitted: [...this.#submissions.keys()] });
  }

  #submit(id: string, { sender, messages }: Submission): void {
    this.#post({ kind: "submit", feature: this.feature.name, id, sender, messages });
  }

  #hide(id: string): void {
    const submission = this.#submissions.get(id);
    if (submission !== undefined) submission.shown = [];
  }

  #settle(id: string, outcome: Outcome): void {
    const submission = this.#submissions.get(id);
    if (submission === undefined) return;
    this.#submissions.delete(id);
    if (outcome.status !== "done") {
      const names = submission.messages.map(({ name }) => name).join(", ");
      console.warn(`harpy: ${this.feature.name} ${outcome.status} ${names}: ${outcome.reason}`);
      this.#show();
    }
    submission.settle(outcome);
  }

  /** Shows what the server decided, with everything it has not decided yet on top. */
  #show(): void {
    let state = this.#decided;
    for (const { shown } of this.#submissions.values()) {
      try {
        state = this.feature.stateAfter(state, shown);
      } catch (error) {
        // Someone else was faster. The server will say so too.
        if (!(error instanceof Refused)) throw error;
      }
    }
    this.feature.state.set(state);
  }
}
