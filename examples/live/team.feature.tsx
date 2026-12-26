import { createState, defineFeature, For } from "@harpy/harpy";
import { z } from "zod";
import { Task } from "./task.ts";

/** What the workers are doing right now, as the program of their company tells it. */
export const Team = defineFeature("team")
  .state({ tasks: [] as readonly Task[], isConnected: false })
  .action("show", { description: "Show a task as it is now", inputSchema: Task, agents: "never" }, (team, task) => ({
    ...team,
    tasks: team.tasks.some(({ id }) => id === task.id)
      ? team.tasks.map(old => (old.id === task.id ? task : old))
      : [...team.tasks, task],
  }))
  .action("setConnected", { description: "Show whether the team can be reached", inputSchema: z.boolean(), agents: "never" }, (team, isConnected) => ({
    ...team, isConnected,
  }))
  .action("ask", { description: "Give the team a task", inputSchema: z.string().min(1) })
  .webSocket("ws://localhost:3001", {
    onOpen: ({ send }) => send("setConnected", true),
    onMessage: (task, { send }) => send("show", task),
    onClose: ({ send }) => send("setConnected", false),
  })
  .after("ask", (title, { socket }) => socket.send(title))
  .render(({ state, send }) => {
    const title = createState("");
    return (
      <section>
        <p role="status">{state().isConnected ? "Connected" : "Connecting…"}</p>
        <ul>
          <For each={() => state().tasks} key={task => task.id}>
            {task => <li class={task().status}><b>{task().worker}</b> {task().title} <i>{task().status}</i></li>}
          </For>
        </ul>
        <form onSubmit={async () => { if ((await send("ask", title())).status === "done") title.set(""); }}>
          <input aria-label="New task" value={title} onInput={({ value }) => title.set(value ?? "")} />
          <button>Tell the team</button>
        </form>
      </section>
    );
  });
