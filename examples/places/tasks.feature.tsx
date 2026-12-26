import { Database } from "bun:sqlite";
import { defineFeature, For, Refused, runOn } from "@harpy/harpy";
import { z } from "zod";

const Task = z.object({ id: z.uuid(), title: z.string().trim().min(1).max(200) });
type Task = z.infer<typeof Task>;

const db = new Database(process.env["TASKS_DB"] ?? ":memory:");
db.run("CREATE TABLE IF NOT EXISTS task (id TEXT PRIMARY KEY, title TEXT NOT NULL)");

function add(tasks: readonly Task[], task: Task): readonly Task[] {
  if (tasks.some(({ id }) => id === task.id)) throw new Refused("This task is already there");
  return [...tasks, task];
}

function finish(tasks: readonly Task[], { id }: Pick<Task, "id">): readonly Task[] {
  if (!tasks.some(task => task.id === id)) throw new Refused("This task is already done");
  return tasks.filter(task => task.id !== id);
}

/** One list for everybody. Changes show at once, the server decides, and only the server knows the database. */
export const Tasks = runOn.both(
  defineFeature("tasks")
    .describe("The tasks that everyone still has to do.")
    .state(db.query<Task, []>("SELECT id, title FROM task ORDER BY rowid").all() as readonly Task[])
    .read(tasks => tasks)
    .action("addTask", { description: "Add a task to the shared list. Choose a new id", inputSchema: Task }, add)
    .after("addTask", ({ id, title }) => void db.run("INSERT INTO task (id, title) VALUES (?, ?)", [id, title]))
    .action("finishTask", { description: "Mark a task as done, which removes it from the list", inputSchema: Task.pick({ id: true }) }, finish)
    .after("finishTask", ({ id }) => void db.run("DELETE FROM task WHERE id = ?", [id]))
    .render(({ state, send }) => (
      <ul>
        <For each={state} key={task => task.id}>
          {task => (
            <li>
              <span class="title">{() => task().title}</span>{" "}
              <button onClick={() => send("finishTask", { id: task().id })}>Done</button>
            </li>
          )}
        </For>
      </ul>
    )),
);
