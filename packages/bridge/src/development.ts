import { scrollPositionsIn, scrollTo, type ScrollPositions } from "@harpy/dom";
import type { FeatureDefinition } from "./feature.ts";
import { ReloadMemory, type RememberedStates } from "./reload-memory.ts";
import { setReloads } from "./reloads.ts";
import { startWorker, type WorkerExtras } from "./worker.ts";

/** Sent by the page before it loads again. What has to happen first is given to `waitUntil`. */
export const BEFORE_RELOAD = "harpy:before-reload";
export interface BeforeReload {
  waitUntil(work: Promise<void>): void;
}

type WorkerMessage =
  | { readonly kind: "recall"; readonly states: RememberedStates }
  /** Answered through the port that comes with it. */
  | { readonly kind: "remember" };

/** What a page leaves for itself. */
interface Kept {
  readonly states: RememberedStates;
  readonly scrolling: ScrollPositions;
}

const RELOAD_KEY = "harpy:reload";
/** A worker that is busy for longer must not hold up the new code. */
const LONGEST_WAIT_MS = 500;

/** Keeps the states of features in the browser when the page loads its new code. Runs before the app's own code. */
export function keepStatesInPage(): void {
  const kept = takeKept();
  const before = kept?.states ?? {};
  const memory = new ReloadMemory();
  memory.recall(before);
  const workers: Worker[] = [];
  let isReloading = false;
  setReloads({
    memory,
    hasReloaded: kept !== null,
    get isReloading() {
      return isReloading;
    },
    include(worker) {
      workers.push(worker);
      worker.postMessage({ kind: "recall", states: before } satisfies WorkerMessage);
    },
  });
  const store = async () => {
    isReloading = true;
    // The browser would scroll before all of the last screen is there, and Firefox then moves with what comes above.
    history.scrollRestoration = "manual";
    const inWorkers = await Promise.all(workers.map(askWorker));
    // A feature that has not started yet still has its state from before.
    const states = Object.assign({}, before, ...inWorkers, memory.remember());
    const scrolling = scrollPositionsIn(document.documentElement);
    try {
      keep({ states, scrolling });
    } catch {
      keep({ states: {}, scrolling });
      console.warn("harpy: the states of the features are too large to keep, so they start again");
    }
  };
  addEventListener(BEFORE_RELOAD, event => (event as CustomEvent<BeforeReload>).detail.waitUntil(store()));
  // By then, the app has shown its last screen.
  if (kept !== null) {
    addEventListener("DOMContentLoaded", () => {
      scrollTo(document.documentElement, kept.scrolling);
      history.scrollRestoration = "auto";
    });
  }
}

function keep(kept: Kept): void {
  sessionStorage.setItem(RELOAD_KEY, JSON.stringify(kept));
}

/** Used once, so that refreshing the page by hand starts over. */
function takeKept(): Kept | null {
  const stored = sessionStorage.getItem(RELOAD_KEY);
  sessionStorage.removeItem(RELOAD_KEY);
  return stored === null ? null : JSON.parse(stored);
}

function askWorker(worker: Worker): Promise<RememberedStates> {
  return new Promise(resolve => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }: MessageEvent<RememberedStates>) => resolve(data);
    worker.postMessage({ kind: "remember" } satisfies WorkerMessage, [port2]);
    setTimeout(() => resolve({}), LONGEST_WAIT_MS);
  });
}

/** Like `startWorker`, for a page that keeps states. */
export function startWorkerWithMemory(features: ReadonlyMap<string, FeatureDefinition<any>>, extras: WorkerExtras = {}): void {
  const memory = new ReloadMemory();
  startWorker(features, { ...extras, memory });
  const receive = self.onmessage!;
  self.onmessage = event => {
    const message = event.data as WorkerMessage;
    if (message.kind === "recall") memory.recall(message.states);
    else if (message.kind === "remember") event.ports[0]!.postMessage(memory.remember());
    else receive.call(self, event);
  };
}
