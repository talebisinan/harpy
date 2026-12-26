/** Plain components. They don't know where the tasks come from. */
import { createState, For, type FormFields, type Live } from "@harpy/harpy";
import type { Task } from "./task.ts";

interface TaskFormProps {
  /** Returns whether the task was added. */
  readonly onAdd: (fields: FormFields) => Promise<boolean>;
}

export function TaskForm({ onAdd }: TaskFormProps) {
  const title = createState("");
  return (
    <form
      onSubmit={async ({ formData }) => {
        if (await onAdd(formData!)) title.set("");
      }}
    >
      <input name="title" value={title} onInput={({ value }) => title.set(value ?? "")} aria-label="New task" />
      <select name="priority" aria-label="Priority"><option>low</option><option>high</option></select>
      <button>Add</button>
    </form>
  );
}

interface TaskListProps {
  readonly tasks: Live<readonly Task[]>;
  readonly onChange: (change: Pick<Task, "id"> & Partial<Task>) => void;
  readonly onRemove: (task: Task) => void;
}

export function TaskList({ tasks, onChange, onRemove }: TaskListProps) {
  return (
    <ul>
      <For each={tasks} key={task => task.id}>
        {task => (
          <li>
            <input
              type="checkbox" checked={task().done} aria-label={`Done: ${task().title}`}
              onChange={() => onChange({ id: task().id, done: !task().done })}
            />
            <span>{task().title}</span>
            <input
              class="note" value={task().note} aria-label={`Note: ${task().title}`}
              onChange={({ value }) => onChange({ id: task().id, note: value ?? "" })}
            />
            <button onClick={() => onRemove(task())}>Remove</button>
          </li>
        )}
      </For>
    </ul>
  );
}
