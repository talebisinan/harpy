import type { HostMessage, PageMessage } from "@harpy/protocol";
import { onUpdateError } from "@harpy/reactive";
import type { FeatureDefinition } from "./feature.ts";
import { BrowserCopy } from "./browser-copy.ts";
import { FeatureHost, type FindCopy } from "./host.ts";
import type { Recorder } from "./recorder.ts";
import { FeatureStore } from "./feature-store.ts";
import type { ReloadMemory } from "./reload-memory.ts";

interface WorkerScope {
  onmessage: ((event: MessageEvent<PageMessage>) => void) | null;
  postMessage(message: HostMessage, transfer: Transferable[]): void;
}

/** What a worker does besides running features, for people who work on the app. */
export interface WorkerExtras {
  /** For the debugging view. */
  readonly recorder?: Recorder | undefined;
  /** For code that changes. */
  readonly memory?: ReloadMemory | undefined;
}

/** Runs features inside the current worker. */
export function startWorker(features: ReadonlyMap<string, FeatureDefinition<any>>, extras: WorkerExtras = {}): void {
  const scope = globalThis as unknown as WorkerScope;
  const post = (message: HostMessage) =>
    scope.postMessage(message, message.kind === "commit" ? [message.batch.ops.buffer] : []);
  const report = (error: unknown) => {
    console.error(error);
    post({ kind: "failed", reason: `A feature in a worker failed: ${error}` });
  };
  onUpdateError(report);
  const store = new FeatureStore(features, { ...extras, onError: report, surroundings: () => host });
  const copies = new Map<string, BrowserCopy>();
  const findCopy: FindCopy = feature => {
    if (!store.isShared(feature)) return null;
    let copy = copies.get(feature);
    if (copy === undefined) copies.set(feature, (copy = new BrowserCopy(store.startCopy(feature), post)));
    return copy;
  };
  const host: FeatureHost = new FeatureHost(store, post, report, { findCopy, place: "background" });
  scope.onmessage = ({ data }) => host.receive(data);
}
