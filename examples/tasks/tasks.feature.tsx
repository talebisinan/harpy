import { createState, defineFeature, Refused, runOn, type Outcome } from "@harpy/harpy";
import { tasksOf } from "./task-repository.ts";
import { TaskForm, TaskList } from "./task-views.tsx";
import { Task } from "./task.ts";

/** Everyone who signed in has tasks of their own. */
export const Tasks = runOn.both(
  defineFeature("tasks")
    .describe("The tasks of this user.")
    .schema(Task)
    .repository(user => tasksOf(user.id))
    .validate(tasks => {
      if (tasks.length > 100) throw new Refused("Finish something first");
    })
    .render(({ state, send }) => {
      const problem = createState("");
      /** Shows why a message was refused, and returns whether it was accepted. */
      const report = async (sending: Promise<Outcome>) => {
        const outcome = await sending;
        problem.set(outcome.status === "done" ? "" : outcome.reason);
        return outcome.status === "done";
      };
      return (
        <section>
          <TaskForm onAdd={fields => report(send("add", { ...fields, id: crypto.randomUUID() }))} />
          <p role="alert">{problem()}</p>
          <TaskList
            tasks={state}
            onChange={change => void report(send("update", change))}
            onRemove={({ id }) => void report(send("remove", { id }))}
          />
        </section>
      );
    }),
);
