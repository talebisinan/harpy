import { FeatureHost, PendingCalls, type FeatureStore, type User } from "@harpy/bridge/host";
import type { Answer, ApprovalRequest, HostMessage, NamedMessage, Outcome, Sender } from "@harpy/protocol";

/** Asks the people who can answer for this user. */
export type AskPeople = (user: User | null, request: ApprovalRequest) => Promise<Answer>;

/** Carries messages from an agent or another program that has no page, for the user it works for. */
export class AgentHost {
  readonly #features: FeatureStore;
  readonly #askPeople: (request: ApprovalRequest) => Promise<Answer>;
  readonly #host: FeatureHost;
  readonly #outcomes = new PendingCalls<Outcome>();

  constructor(
    features: FeatureStore,
    user: User | null,
    askPeople: (request: ApprovalRequest) => Promise<Answer>,
    report: (error: unknown) => void,
  ) {
    this.#features = features;
    this.#askPeople = askPeople;
    this.#host = new FeatureHost(features, message => this.#receive(message), report, { user });
  }

  /** Takes over what changed about the user, who must be the same one. */
  updateUser(user: User): void {
    this.#host.updateUser(user);
  }

  deliver(feature: string, sender: Sender, messages: readonly NamedMessage[]): Promise<Outcome> {
    if (!this.#features.has(feature)) {
      return Promise.resolve({ status: "failed", reason: `"${feature}" only runs in an open page` });
    }
    return new Promise(resolve =>
      this.#host.receive({ kind: "deliver", call: this.#outcomes.open(resolve), feature, sender, messages }));
  }

  #receive(message: HostMessage): void {
    switch (message.kind) {
      case "outcome":
        return this.#outcomes.settle(message.call, message.outcome);
      case "ask":
        void this.#askPeople(message.request).then(answer =>
          this.#host.receive({ kind: "answer", question: message.question, answer }));
        return;
      case "send":
        void this.deliver(message.feature, message.sender, message.messages).then(outcome =>
          this.#host.receive({ kind: "outcome", call: message.call, outcome }));
    }
  }
}
