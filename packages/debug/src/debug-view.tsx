import type { recordMessages } from "@harpy/bridge/page";
import { For, Show } from "@harpy/jsx";
import type { ErrorRecord, MessageRecord, RecordedChange, RecordedSender } from "@harpy/protocol";
import { computed, createState, type Live } from "@harpy/reactive";
import { addRecords, changesOf, decidingRecord, firstRecord, isTakenBack, outcomeOf, timeOf, type MessageRow, type Row } from "./rows.ts";

/** Remembers for this tab that the view is open, so that it still is after a reload. */
const IS_OPEN = "harpy-debug-open";

const PLACES = {
  page: "on the page",
  background: "in the background",
  server: "on the server",
} satisfies Record<MessageRecord["place"], string>;

const CONSEQUENCES = {
  start: "The feature could not start, so its place stays empty.",
  update: "No <ErrorBoundary> caught it, so what failed may show an old value.",
  event: "It came from an event handler, so the screen stays as it was.",
} satisfies Record<ErrorRecord["during"], string>;

const UUID = /([0-9a-f]{8})(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g;

/* Everything live is written as a function here, so that this file works with and without the plugin for live expressions. */

/** A button that opens the list of messages and errors. Nothing is sent to it while it is closed. */
export function DebugView({ page }: { readonly page: ReturnType<typeof recordMessages> }) {
  const isOpen = createState(false);
  const rows = createState<readonly Row[]>([]);
  const filter = createState("");
  let clearedAt = 0;
  let stopWatching = () => {};

  const open = () => {
    isOpen.set(true);
    sessionStorage.setItem(IS_OPEN, "");
    stopWatching = page.watch(records => rows.update(old => addRecords(old, records.filter(({ at }) => at > clearedAt))));
  };
  const close = () => {
    stopWatching();
    isOpen.set(false);
    rows.set([]);
    sessionStorage.removeItem(IS_OPEN);
  };
  const clear = () => {
    clearedAt = Date.now();
    rows.set([]);
  };
  const shown = computed(() => {
    const wanted = filter().trim().toLowerCase();
    return wanted === "" ? rows() : rows().filter(row => titleOf(row).toLowerCase().includes(wanted));
  });
  if (sessionStorage.getItem(IS_OPEN) !== null) open();

  return (
    <Show when={() => isOpen()} fallback={<button class="open" onClick={open}>Messages</button>}>
      <section aria-label="Messages">
        <header>
          <h2>Messages</h2>
          <input
            type="search" placeholder="Filter by feature, message, sender or error" aria-label="Filter messages"
            value={() => filter()} onInput={({ value }) => filter.set(value ?? "")}
          />
          <button onClick={clear}>Clear</button>
          <button onClick={close}>Close</button>
        </header>
        <Show when={() => shown().length > 0} fallback={<p class="empty">{() => (rows().length > 0 ? "Nothing matches the filter" : "No messages yet")}</p>}>
          <ol>
            <For each={shown} key={row => row.key}>{row => (row().kind === "error" ? <ErrorLine error={row as Live<ErrorRecord>} /> : <MessageLine row={row as Live<MessageRow>} />)}</For>
          </ol>
        </Show>
      </section>
    </Show>
  );
}

function ErrorLine({ error }: { readonly error: Live<ErrorRecord> }) {
  return (
    <li data-status={() => errorStatus(error())}>
      <details>
        <summary>
          <time>{() => timeText(error().at)}</time>
          <b>{() => error().feature}</b>
          <span class="sender">view</span>
          <span class="status">{() => errorStatus(error())}</span>
          <span class="summary">{() => error().error}</span>
        </summary>
        <p>{() => `Failed ${PLACES[error().place]}. ${consequenceOf(error())}`}</p>
        <pre class="payload">{() => error().stack ?? error().error}</pre>
      </details>
    </li>
  );
}

function MessageLine({ row }: { readonly row: Live<MessageRow> }) {
  const outcome = computed(() => outcomeOf(row()));
  const changes = computed(() => changesOf(row()));
  const reason = computed(() => {
    const now = outcome();
    return now === null || now.status === "done" ? "" : now.reason;
  });
  const payloads = computed(() => firstRecord(row()).messages.filter(({ payload }) => payload !== null));
  return (
    <li data-status={() => outcome()?.status ?? "running"}>
      <details>
        <summary>
          <time>{() => timeText(timeOf(row()))}</time>
          <b>{() => nameOf(row())}</b>
          <span class="sender">{() => senderText(firstRecord(row()).sender)}</span>
          <span class="status">{() => outcome()?.status ?? "running"}</span>
          <span class="summary">{() => reason() || (outcome() === null && changes().changes.length === 0 ? "" : summaryOf(changes()))}</span>
        </summary>
        <p>{() => runText(row())}</p>
        <Show when={() => reason() !== ""}><p class="reason">{() => reason()}</p></Show>
        <For each={payloads} key={message => message}>{message => <pre class="payload">{() => message().payload}</pre>}</For>
        <Show when={() => isTakenBack(row())}><p>The browser showed these changes at once and took them back:</p></Show>
        <ul>
          <For each={() => changes().changes} key={change => change}>{change => <Change change={change} />}</For>
        </ul>
        <Show when={() => changes().hasMoreChanges}><p>There are more changes than these.</p></Show>
      </details>
    </li>
  );
}

function Change({ change }: { readonly change: Live<RecordedChange> }) {
  return (
    <li>
      <code>{() => change().path || "state"}</code>
      <Show when={() => change().before !== null}><del>{() => change().before}</del></Show>
      <Show when={() => change().after !== null}><ins>{() => change().after}</ins></Show>
    </li>
  );
}

function nameOf(row: MessageRow): string {
  const { feature, messages } = firstRecord(row);
  return `${feature}.${messages.map(({ name }) => name).join(", ")}`;
}

function errorStatus({ isCaught }: ErrorRecord): string {
  return isCaught ? "caught" : "error";
}

function consequenceOf({ during, isCaught }: ErrorRecord): string {
  return isCaught ? "An <ErrorBoundary> shows its fallback instead." : CONSEQUENCES[during];
}

/** What the filter searches. */
function titleOf(row: Row): string {
  if (row.kind === "error") return `${row.feature} view ${errorStatus(row)} ${row.error}`;
  return `${nameOf(row)} ${senderText(firstRecord(row).sender)} ${outcomeOf(row)?.status ?? "running"}`;
}

function senderText(sender: RecordedSender): string {
  switch (sender.kind) {
    case "thisPage":
      return "this page";
    case "otherPage":
      return "another page";
    case "otherUser":
      return "another user";
    case "agent":
      return `agent ${sender.name}`;
    case "feature":
      return `connection of ${sender.name}`;
    case "otherServer":
      return "another server";
  }
}

function summaryOf({ changes, hasMoreChanges }: Pick<MessageRecord, "changes" | "hasMoreChanges">): string {
  const [first] = changes;
  if (first === undefined) return "No change";
  if (hasMoreChanges) return `More than ${changes.length} changes`;
  if (changes.length > 1) return `${changes.length} changes`;
  // A generated id would leave no room for the rest.
  const name = (first.path || "state").replaceAll(UUID, "$1…");
  if (first.before === null) return `${name} added: ${first.after}`;
  return first.after === null ? `${name} removed` : `${name}: ${first.before} → ${first.after}`;
}

function runText(row: MessageRow): string {
  const { place, duration } = decidingRecord(row);
  const where = row.browser !== null && row.server !== null ? "in the browser and on the server" : PLACES[place];
  if (duration === null) return `Running ${where}`;
  return `Ran ${where} in ${duration.toFixed(1)} ms`;
}

function timeText(at: number): string {
  const time = new Date(at);
  const two = (part: number) => String(part).padStart(2, "0");
  return `${two(time.getHours())}:${two(time.getMinutes())}:${two(time.getSeconds())}.${String(time.getMilliseconds()).padStart(3, "0")}`;
}
