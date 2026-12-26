import type { Repository } from "@harpy/harpy";
import { SQL } from "bun";
import type { Task } from "./task.ts";

const sql = new SQL("sqlite://:memory:");
await sql`CREATE TABLE task (owner TEXT, id TEXT, title TEXT, priority TEXT, done INTEGER, note TEXT, PRIMARY KEY (owner, id))`;

export const tasksOf = (owner: string): Repository<Task> => ({
  async load() {
    const rows = await sql`SELECT id, title, priority, done, note FROM task WHERE owner = ${owner} ORDER BY rowid`;
    return rows.map((row: Task) => ({ ...row, done: Boolean(row.done) }));
  },
  save: ({ id, title, priority, done, note }) => sql`
    INSERT INTO task VALUES (${owner}, ${id}, ${title}, ${priority}, ${done}, ${note})
    ON CONFLICT DO UPDATE SET title = excluded.title, priority = excluded.priority, done = excluded.done, note = excluded.note`,
  delete: id => sql`DELETE FROM task WHERE owner = ${owner} AND id = ${id}`,
});
