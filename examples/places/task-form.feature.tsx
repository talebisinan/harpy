import { createState, defineFeature, Show } from "@harpy/harpy";
import { Tasks } from "./tasks.feature.tsx";

/** Runs in the browser, so typing never waits for the network. Only finished tasks are sent. */
export const TaskForm = defineFeature("task-form")
  .render(({ send }) => {
    const draft = createState("");
    const problem = createState("");

    const submit = async () => {
      const title = draft();
      if (title.trim() === "") return;
      draft.set("");
      const outcome = await send(Tasks, "addTask", { id: crypto.randomUUID(), title });
      problem.set(outcome.status === "done" ? "" : `Not added: ${outcome.reason}`);
      // Give the text back, unless the next task is already being typed.
      if (outcome.status !== "done" && draft() === "") draft.set(title);
    };

    return (
      <>
        <form onSubmit={submit}>
          <input placeholder="New task" value={draft} onInput={event => draft.set(event.value ?? "")} />
        </form>
        <Show when={problem}><p role="alert">{problem}</p></Show>
      </>
    );
  });
