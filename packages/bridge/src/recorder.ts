import type { DebugRecord, ErrorRecord, MessageRecord, NamedMessage, Outcome, RecordedSender, Sender, User } from "@harpy/protocol";
import { findChanges, shorten } from "./state-changes.ts";
import type { Surroundings } from "./running-feature.ts";
import { ViewErrors } from "./view-errors.ts";

/* Everything here runs only while an app is being debugged. */

/** How many messages and errors each place remembers, so that the view also shows what happened before it was opened. */
const REMEMBERED = 500;
/** Records are written a moment after the message, so that a message is not slower for being recorded. */
const WRITE_AFTER_MS = 30;
const LONGEST_PAYLOAD = 2_000;

type Place = MessageRecord["place"];

/** The page that looks at the records. */
export interface Viewer {
  readonly user: User | null;
}

interface Watcher {
  readonly viewer: Viewer;
  readonly mayUse: (feature: string) => boolean;
  /** Whether people sign in, so that somebody without a user is not known to be the same person. */
  readonly knowsUsers: boolean;
  readonly onRecords: (records: readonly DebugRecord[]) => void;
}

/** Something that happened, in the form in which it is remembered. */
interface Entry {
  readonly key: string;
  /** What this viewer may know about it. Null if that is nothing. */
  recordFor(watcher: Watcher): DebugRecord | null;
}

/** Something that happened, and may still go on. */
interface Unwritten {
  write(): Entry;
}

/** One time that messages were sent together. */
interface Run {
  readonly record: Omit<MessageRecord, "sender">;
  /** Null for messages that another server handled. */
  readonly sender: Sender | null;
  /** Whose state it is about. Null if everybody shares it. */
  readonly owner: User | null;
  /** Where the message came in, which is the host of a page if a page sent it. */
  readonly surroundings: Surroundings | null;
}

/** The features of one place report to it what they do. It remembers the latest messages and tells whoever is watching. */
export class Recorder {
  readonly #entries = new Map<string, Entry>();
  readonly #watchers = new Set<Watcher>();
  readonly #unwritten = new Set<Unwritten>();
  readonly #viewErrors = new WeakMap<Viewer, Map<string, ViewErrors>>();
  readonly #place: Place;
  #isWaiting = false;

  constructor(place: Place) {
    this.#place = place;
  }

  /** `owner` is the user whose state it is, or null for a state that everybody shares. */
  for(feature: string, owner: User | null): FeatureRecorder {
    return new FeatureRecorder(this, feature, this.#place, owner);
  }

  /** `viewer` is the page that has the view open. Nobody else is told about its errors. */
  errorsOf(feature: string, viewer: Viewer): ViewErrors {
    let ofViewer = this.#viewErrors.get(viewer);
    if (ofViewer === undefined) this.#viewErrors.set(viewer, (ofViewer = new Map()));
    let errors = ofViewer.get(feature);
    if (errors === undefined) ofViewer.set(feature, (errors = this.#newViewErrors(feature, viewer)));
    return errors;
  }

  #newViewErrors(feature: string, viewer: Viewer): ViewErrors {
    return new ViewErrors(about => {
      const record: ErrorRecord = { ...about, kind: "error", key: crypto.randomUUID(), at: Date.now(), feature, place: this.#place };
      const entry: Entry = {
        key: record.key,
        recordFor: watcher => (watcher.viewer === viewer && watcher.mayUse(feature) ? record : null),
      };
      this.note({ write: () => entry });
    });
  }

  watch(watcher: Watcher): () => void {
    this.#write();
    this.#tell(watcher, [...this.#entries.values()]);
    this.#watchers.add(watcher);
    return () => void this.#watchers.delete(watcher);
  }

  /** Has something written down soon, together with all others until then. */
  note(happening: Unwritten): void {
    // Added again, so that the latest ones stay if there are too many.
    this.#unwritten.delete(happening);
    this.#unwritten.add(happening);
    if (this.#unwritten.size > REMEMBERED) {
      const [oldest] = this.#unwritten;
      this.#unwritten.delete(oldest!);
    }
    if (this.#isWaiting) return;
    this.#isWaiting = true;
    setTimeout(() => {
      this.#isWaiting = false;
      const written = this.#write();
      for (const watcher of this.#watchers) this.#tell(watcher, written);
    }, WRITE_AFTER_MS);
  }

  #write(): readonly Entry[] {
    const written = [...this.#unwritten].map(happening => happening.write());
    this.#unwritten.clear();
    for (const entry of written) this.#entries.set(entry.key, entry);
    for (const key of this.#entries.keys()) {
      if (this.#entries.size <= REMEMBERED) break;
      this.#entries.delete(key);
    }
    return written;
  }

  #tell(watcher: Watcher, entries: readonly Entry[]): void {
    const records = entries.flatMap(entry => entry.recordFor(watcher) ?? []);
    if (records.length > 0) watcher.onRecords(records);
  }
}

/** What this viewer may know about a run. Null if that is nothing. */
function recordOf({ viewer, mayUse, knowsUsers }: Watcher, { record, sender, owner, surroundings }: Run): MessageRecord | null {
  if (owner !== null && owner.id !== viewer.user?.id) return null;
  if (!mayUse(record.feature)) return null;
  if (sender === null) return { ...record, sender: { kind: "otherServer" } };
  // A host is the viewer of its own page.
  const isThisPage = (surroundings as unknown) === viewer;
  if (sender.kind === "feature" && sender.user === null) return { ...record, sender: { kind: "feature", name: sender.name } };
  const isSameUser = !knowsUsers || (sender.user !== null && sender.user.id === viewer.user?.id);
  if (isThisPage || isSameUser) return { ...record, sender: describeSender(sender, isThisPage) };
  // What somebody else tried is their business. What it changed in a shared state is not.
  return {
    ...record,
    sender: { kind: "otherUser" },
    messages: record.messages.map(({ name }) => ({ name, payload: null })),
    outcome: withoutDetails(record.outcome),
  };
}

function withoutDetails(outcome: Outcome | null): Outcome | null {
  if (outcome === null || outcome.status === "done") return outcome;
  const reason = "Only the sender can see why";
  return outcome.status === "failed" ? { status: "failed", reason } : { status: "refused", reason, message: outcome.message };
}

function describeSender(sender: Sender, isThisPage: boolean): RecordedSender {
  if (sender.kind === "person") return { kind: isThisPage ? "thisPage" : "otherPage" };
  return { kind: sender.kind, name: sender.name };
}

/** Records the messages of one running feature. */
export class FeatureRecorder {
  readonly #recorder: Recorder;
  readonly #feature: string;
  readonly #place: Place;
  readonly #owner: User | null;

  constructor(recorder: Recorder, feature: string, place: Place, owner: User | null) {
    this.#recorder = recorder;
    this.#feature = feature;
    this.#place = place;
    this.#owner = owner;
  }

  /** `id` is what a browser submitted the messages under, so that its own record can be matched with this one. */
  start(sender: Sender | null, messages: readonly NamedMessage[], surroundings: Surroundings | null, id: string | null): RecordedRun {
    const about = { key: id ?? crypto.randomUUID(), feature: this.#feature, place: this.#place };
    return new RecordedRun(this.#recorder, about, messages, { sender, owner: this.#owner, surroundings });
  }

  addFromOtherServer(id: string | null, messages: readonly NamedMessage[], before: unknown, after: unknown): void {
    const run = this.start(null, messages, null, id);
    run.change(before, after);
    run.finish({ status: "done" });
  }
}

/** Collects what becomes of messages. It holds on to whole states only until they are compared, a moment later. */
export class RecordedRun {
  readonly #recorder: Recorder;
  readonly #about: Pick<MessageRecord, "key" | "feature" | "place">;
  readonly #from: Omit<Run, "record">;
  readonly #at = Date.now();
  readonly #startedAt = performance.now();
  #messages: readonly NamedMessage[] | null;
  #written: MessageRecord["messages"] = [];
  #states: { readonly before: unknown; readonly after: unknown } | null = null;
  #changes: ReturnType<typeof findChanges> = { changes: [], hasMoreChanges: false };
  #outcome: Outcome | null = null;
  #duration: number | null = null;

  constructor(
    recorder: Recorder, about: Pick<MessageRecord, "key" | "feature" | "place">, messages: readonly NamedMessage[], from: Omit<Run, "record">,
  ) {
    this.#recorder = recorder;
    this.#about = about;
    this.#messages = messages;
    this.#from = from;
    recorder.note(this);
  }

  change(before: unknown, after: unknown): void {
    if (Object.is(before, after)) return;
    this.#states = { before, after };
    this.#recorder.note(this);
  }

  finish(outcome: Outcome): void {
    this.#outcome = outcome;
    this.#duration = performance.now() - this.#startedAt;
    this.#recorder.note(this);
  }

  fail(error: unknown): void {
    this.finish({ status: "failed", reason: String(error) });
  }

  write(): Entry {
    if (this.#messages !== null) {
      this.#written = this.#messages.map(({ name, payload }) => ({ name, payload: shorten(payload, LONGEST_PAYLOAD) }));
      this.#messages = null;
    }
    if (this.#states !== null) {
      this.#changes = findChanges(this.#states.before, this.#states.after);
      this.#states = null;
    }
    const record: Run["record"] = {
      kind: "message", ...this.#about, ...this.#changes, at: this.#at, messages: this.#written, outcome: this.#outcome, duration: this.#duration,
    };
    const run: Run = { ...this.#from, record };
    return { key: record.key, recordFor: watcher => recordOf(watcher, run) };
  }
}
