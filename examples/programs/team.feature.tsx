import { createState, defineFeature, For, Refused, runOn } from "@harpy/harpy";
import { z } from "zod";
import { Task } from "../live/task.ts";
import { isTeam } from "./sign-in.ts";

/** What the workers are doing right now. Their programs connect to `/team` and say so. */
export const Team = runOn.server(
  defineFeature("team")
    .authorize(() => true)
    .state([] as readonly Task[])
    .action("show", { description: "Show a task as it is now", inputSchema: Task, authorize: isTeam }, (tasks, task) =>
      tasks.some(({ id }) => id === task.id) ? tasks.map(old => (old.id === task.id ? task : old)) : [...tasks, task])
    .action("ask", { description: "Give the team a task", inputSchema: z.string().min(1) })
    .acceptWebSocket("/team", { authorize: isTeam, onMessage: (task, { send }) => send("show", task) })
    .after("ask", (title, { sockets }) => {
      const [first] = sockets;
      if (first === undefined) throw new Refused("Nobody from the team is here right now");
      first.send({ title });
    })
    .render(({ state, send }) => {
      const title = createState("");
      const problem = createState("");
      const ask = async () => {
        const outcome = await send("ask", title());
        problem.set(outcome.status === "done" ? "" : outcome.reason);
        if (outcome.status === "done") title.set("");
      };
      return (
        <section>
          <ul>
            <For each={state} key={task => task.id}>
              {task => <li class={task().status}><b>{task().worker}</b> {task().title} <i>{task().status}</i></li>}
            </For>
          </ul>
          <form onSubmit={ask}>
            <input aria-label="New task" value={title} onInput={({ value }) => title.set(value ?? "")} />
            <button>Tell the team</button>
          </form>
          <p role="alert">{problem()}</p>
        </section>
      );
    }),
);
