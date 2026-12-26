import type { FeatureParts } from "./feature.ts";
import { isJson } from "./json.ts";
import type { RunningFeature } from "./running-feature.ts";

interface RememberedState {
  /** What the feature started with, and the messages it understood. */
  readonly origin: string;
  /** As JSON. */
  readonly state: string;
}

/** By the name of the state. Null if it is what its feature started with, because a new start value should show at once. */
export type RememberedStates = Readonly<Record<string, RememberedState | null>>;

interface Remembering {
  readonly origin: string;
  readonly first: string;
  readonly feature: RunningFeature;
}

/** Carries the states of features over to their new code. Only for development. */
export class ReloadMemory {
  readonly #before = new Map<string, RememberedState | null>();
  readonly #running = new Map<string, Remembering>();

  /** Lets features that start from now on continue with these states. */
  recall(states: RememberedStates): void {
    for (const [name, state] of Object.entries(states)) this.#before.set(name, state);
  }

  /** Starts a feature with its state from before, if that still fits the new code. */
  begin(name: string, parts: FeatureParts<any, any>, initial: unknown, start: (state: unknown) => RunningFeature): RunningFeature {
    const origin = originOf(parts, initial);
    const before = this.#before.get(name);
    this.#before.delete(name);
    const feature = start(before?.origin === origin ? JSON.parse(before.state) : initial);
    this.#running.set(name, { origin, first: JSON.stringify(initial) ?? "", feature });
    return feature;
  }

  /** The states of the features that have started. */
  remember(): RememberedStates {
    const states: Record<string, RememberedState | null> = {};
    for (const [name, { origin, first, feature }] of this.#running) {
      const state = feature.state();
      const json = JSON.stringify(state);
      states[name] = json !== undefined && json !== first && isJson(state) ? { origin, state: json } : null;
    }
    return states;
  }
}

/** Changes if an old state may not fit any more: with another first state, or if a message takes something else. */
function originOf({ actions = {} }: FeatureParts<any, any>, initial: unknown): string {
  return JSON.stringify([initial, Object.entries(actions).map(([name, { inputSchema }]) => {
    try {
      return [name, inputSchema?.["~standard"].jsonSchema?.input({ target: "draft-2020-12" })];
    } catch {
      // Some schemas cannot be described, such as one for a function.
      return [name];
    }
  })]);
}
