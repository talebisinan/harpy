/** Updates that belong together, on the page that shows them. */
interface HeldGroup {
  readonly features: Set<string>;
  readonly ids: Set<string>;
  /** Senders that may still add messages, plus messages whose changes have not arrived. */
  missing: number;
  readonly updates: (() => void)[];
  readonly deadline: ReturnType<typeof setTimeout>;
}

/** After this long, showing part of the updates is better than showing none. */
const LONGEST_HOLD_MS = 500;

/** Holds back the updates of features in a group until all of them have arrived, and then shows them at once. */
export class FrameGate {
  readonly #byId = new Map<string, HeldGroup>();
  readonly #byFeature = new Map<string, HeldGroup>();
  readonly #longestHold: number;

  constructor(longestHold = LONGEST_HOLD_MS) {
    this.#longestHold = longestHold;
  }

  /** One more thing has to arrive before the group can be shown. `feature` is the one it changes, if any. */
  expect(id: string, feature: string | null): void {
    let group = this.#byId.get(id) ?? this.#start(id);
    group.missing++;
    if (feature === null) return;
    const other = this.#byFeature.get(feature);
    // Two groups that share a feature can only be shown together.
    if (other !== undefined && other !== group) group = this.#merge(other, group);
    group.features.add(feature);
    this.#byFeature.set(feature, group);
  }

  arrive(id: string): void {
    const group = this.#byId.get(id);
    // It can come after the deadline.
    if (group !== undefined && --group.missing === 0) this.#release(group);
  }

  /** Shows an update now, or together with the group its feature belongs to. */
  pass(feature: string, update: () => void): void {
    const group = this.#byFeature.get(feature);
    if (group === undefined) update();
    else group.updates.push(update);
  }

  #start(id: string): HeldGroup {
    const group: HeldGroup = {
      features: new Set(), ids: new Set([id]), missing: 0, updates: [],
      deadline: setTimeout(() => this.#release(group), this.#longestHold),
    };
    this.#byId.set(id, group);
    return group;
  }

  /** Keeps the older group, and with it the earlier deadline. */
  #merge(into: HeldGroup, from: HeldGroup): HeldGroup {
    clearTimeout(from.deadline);
    into.missing += from.missing;
    into.updates.push(...from.updates);
    for (const id of from.ids) {
      into.ids.add(id);
      this.#byId.set(id, into);
    }
    for (const feature of from.features) {
      into.features.add(feature);
      this.#byFeature.set(feature, into);
    }
    return into;
  }

  #release(group: HeldGroup): void {
    clearTimeout(group.deadline);
    for (const id of group.ids) this.#byId.delete(id);
    for (const feature of group.features) this.#byFeature.delete(feature);
    for (const update of group.updates) {
      try {
        update();
      } catch (error) {
        // One broken view must not keep the others from updating.
        reportError(error);
      }
    }
  }
}
