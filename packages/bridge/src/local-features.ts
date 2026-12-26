import type { FeatureDefinition } from "./feature.ts";
import type { Connection, ConnectionEvents } from "./feature-page.ts";
import { FeatureHost } from "./host.ts";
import type { Recorder } from "./recorder.ts";
import { FeatureStore } from "./feature-store.ts";
import { reloads } from "./reloads.ts";

/** Runs features in the page itself. `serveApp` leaves this file out of apps where all of them run elsewhere. */
export function connectLocally(
  features: ReadonlyMap<string, FeatureDefinition<any>>,
  events: ConnectionEvents,
  recorder: Recorder | undefined,
): Connection {
  const report = (error: unknown) => reportError(error);
  const store = new FeatureStore(features, { onError: report, surroundings: () => host, recorder, memory: reloads?.memory });
  const host: FeatureHost = new FeatureHost(store, events.receive, report, { place: "page" });
  return { send: message => host.receive(message) };
}
