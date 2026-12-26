import type { Entry, Journal, Recorded } from "@harpy/bridge/host";
import { SQL } from "bun";

const CHANNEL = "harpy";
/** Entries stay a while after a state was kept, for servers that fell behind and pages that send again. */
const KEEP_ENTRIES_FOR = "1 day";
/** Any number, as long as all servers of an app use the same. */
const SETUP_LOCK = 4_277_211;

/** Keeps the journal in two tables of a PostgreSQL database, which it creates. */
export class PostgresJournal implements Journal {
  readonly #sql: SQL;
  /** Names can contain who a state belongs to, so the servers tell each other only a hash. */
  readonly #namesByHash = new Map<string, string>();

  private constructor(sql: SQL) {
    this.#sql = sql;
  }

  static async connect(url: string): Promise<PostgresJournal> {
    const sql = new SQL(url);
    await sql.begin(async sql => {
      // Several servers may start at once, and creating a table twice at the same time fails.
      await sql`select pg_advisory_xact_lock(${SETUP_LOCK})`;
      await sql`create table if not exists harpy_states (
        name text primary key, position bigint not null, state jsonb not null
      )`;
      await sql`create table if not exists harpy_entries (
        name text not null, position bigint not null, id text, messages jsonb not null,
        added_at timestamptz not null default now(), primary key (name, position)
      )`;
    });
    return new PostgresJournal(sql);
  }

  async open(name: string, initial: () => Promise<unknown>): Promise<Recorded> {
    this.#namesByHash.set(Bun.MD5.hash(name, "hex"), name);
    const known = await this.#find(name);
    if (known !== null) return known;
    const state = JSON.stringify(await initial());
    await this.#sql`insert into harpy_states values (${name}, 0, ${state}::text::jsonb) on conflict do nothing`;
    // Another server may have been first.
    return (await this.#find(name))!;
  }

  async readAfter(name: string, position: number): Promise<readonly Entry[]> {
    const rows = await this.#sql`
      select position, id, messages::text from harpy_entries where name = ${name} and position > ${position} order by position`;
    return rows.map((row: { position: string; id: string | null; messages: string }) =>
      ({ position: Number(row.position), id: row.id, messages: JSON.parse(row.messages) }));
  }

  async append(name: string, { position, id, messages }: Entry): Promise<boolean> {
    // One statement, so the others hear of it exactly if it was added.
    const added = await this.#sql`
      with added as (
        insert into harpy_entries (name, position, id, messages)
        values (${name}, ${position}, ${id}, ${JSON.stringify(messages)}::text::jsonb)
        on conflict do nothing returning name
      )
      select pg_notify(${CHANNEL}, md5(name)) from added`;
    return added.length > 0;
  }

  async keep(name: string, { position, state }: Recorded): Promise<void> {
    await this.#sql`
      update harpy_states set position = ${position}, state = ${JSON.stringify(state)}::text::jsonb
      where name = ${name} and position < ${position}`;
    await this.#sql`
      delete from harpy_entries where name = ${name} and added_at < now() - ${KEEP_ENTRIES_FOR}::text::interval
      and position <= (select position from harpy_states where name = ${name})`;
  }

  async watch(onChange: (name: string) => void): Promise<void> {
    await this.#sql.listen(CHANNEL, hash => {
      const name = this.#namesByHash.get(hash);
      if (name !== undefined) onChange(name);
    });
  }

  close(): Promise<void> {
    return this.#sql.close();
  }

  async #find(name: string): Promise<Recorded | null> {
    const [row] = await this.#sql`select position, state::text from harpy_states where name = ${name}`;
    return row === undefined ? null : { position: Number(row.position), state: JSON.parse(row.state) };
  }
}
