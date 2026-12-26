import type { DebugRecord, ErrorRecord, MessageRecord } from "@harpy/protocol";

const MOST_ROWS = 500;

/** One line of the view. */
export type Row = MessageRow | ErrorRecord;

/** A message that ran in the browser and on the server is one line with both records. */
export interface MessageRow {
  readonly kind: "message";
  readonly key: string;
  readonly browser: MessageRecord | null;
  readonly server: MessageRecord | null;
}

/** Adds new records to the rows, or puts them in place of older ones for the same message. The latest one comes first. */
export function addRecords(rows: readonly Row[], records: readonly DebugRecord[]): readonly Row[] {
  const byKey = new Map(rows.map(row => [row.key, row]));
  for (const record of records) {
    byKey.set(record.key, record.kind === "error" ? record : withRecord(byKey.get(record.key), record));
  }
  // Sorting keeps the order of messages of the same millisecond, so the later one is put first beforehand.
  return [...byKey.values()].reverse().sort((a, b) => timeOf(b) - timeOf(a)).slice(0, MOST_ROWS);
}

function withRecord(row: Row | undefined, record: MessageRecord): MessageRow {
  const old = row?.kind === "message" ? row : { kind: "message" as const, key: record.key, browser: null, server: null };
  return record.place === "server" ? { ...old, server: record } : { ...old, browser: record };
}

/** The record that counts. The server decides, if the message got there. */
export function decidingRecord({ browser, server }: MessageRow): MessageRecord {
  return (server ?? browser)!;
}

/** The record from where the message came in, which knows its sender best. */
export function firstRecord({ browser, server }: MessageRow): MessageRecord {
  return (browser ?? server)!;
}

export function outcomeOf({ browser, server }: MessageRow): MessageRecord["outcome"] {
  return server?.outcome ?? browser?.outcome ?? null;
}

export function changesOf(row: MessageRow): Pick<MessageRecord, "changes" | "hasMoreChanges"> {
  const deciding = decidingRecord(row);
  // Until the server has changed anything, the browser shows its own result.
  return deciding.changes.length > 0 ? deciding : firstRecord(row);
}

/** Whether the browser showed a change that the server then refused. */
export function isTakenBack(row: MessageRow): boolean {
  const { browser, server } = row;
  return browser !== null && browser.changes.length > 0 && (server?.changes.length ?? 0) === 0
    && outcomeOf(row) !== null && outcomeOf(row)!.status !== "done";
}

export function timeOf(row: Row): number {
  return row.kind === "error" ? row.at : firstRecord(row).at;
}
