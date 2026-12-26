import { createState, defineFeature, runOn } from "@harpy/harpy";
import { Stack } from "@harpy/ui";
import "@harpy/ui/style.css";
import "./tasks.css";
import { taskRepository } from "./task-repository.ts";
import { Task } from "./task.ts";
import { TaskForm, TaskList } from "./task-views.tsx";

/** Runs on the server and in the browser, so changes show at once and are saved. AI agents can use it at `/mcp`. */
export const Tasks = runOn.both(
  defineFeature("tasks")
    .describe("What there is to do.")
    .schema(Task)
    .repository(taskRepository)
    .render(({ state, send }) => {
      const problem = createState("");
      return (
        <Stack>
          <h1>Tasks</h1>
          <TaskForm
            problem={problem}
            onAdd={async title => {
              const outcome = await send("add", { id: crypto.randomUUID(), title, done: false });
              problem.set(outcome.status === "done" ? "" : outcome.reason);
              return outcome.status === "done";
            }}
          />
          <TaskList
            tasks={state}
            onToggle={({ id, done }) => send("update", { id, done: !done })}
            onRemove={({ id }) => send("remove", { id })}
          />
        </Stack>
      );
    }),
);
