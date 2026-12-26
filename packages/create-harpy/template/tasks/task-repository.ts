import type { Repository } from "@harpy/harpy";
import { SQL } from "bun";
import type { Task } from "./task.ts";

const sql = new SQL(`sqlite://${process.env["DATABASE"] ?? "tasks.sqlite"}`);
await sql`CREATE TABLE IF NOT EXISTS task (id TEXT PRIMARY KEY, title TEXT NOT NULL, done INTEGER NOT NULL)`;

/** The only code that knows the database. It never reaches the browser. */
export const taskRepository: Repository<Task> = {
  async load() {
    const rows: Task[] = await sql`SELECT id, title, done FROM task ORDER BY rowid`;
    return rows.map(row => ({ ...row, done: Boolean(row.done) }));
  },
  save: ({ id, title, done }) => sql`
    INSERT INTO task VALUES (${id}, ${title}, ${done})
    ON CONFLICT DO UPDATE SET title = excluded.title, done = excluded.done`,
  delete: id => sql`DELETE FROM task WHERE id = ${id}`,
};
