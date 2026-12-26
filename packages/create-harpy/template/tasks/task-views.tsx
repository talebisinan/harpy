import { createState, For, Show, type Live } from "@harpy/harpy";
import { Button, List, Row, Text } from "@harpy/ui";
import type { Task } from "./task.ts";

interface TaskFormProps {
  readonly problem: Live<string>;
  /** Returns whether the task was added. */
  readonly onAdd: (title: string) => Promise<boolean>;
}

export function TaskForm({ problem, onAdd }: TaskFormProps) {
  const title = createState("");
  return (
    <form
      onSubmit={async () => {
        if (await onAdd(title())) title.set("");
      }}
    >
      <Row>
        <input value={title} onInput={({ value }) => title.set(value ?? "")} aria-label="New task" placeholder="What is there to do?" />
        <Button type="submit" variant="primary" icon="plus">Add</Button>
      </Row>
      <Text as="p" role="alert" tone="danger">{problem()}</Text>
    </form>
  );
}

interface TaskListProps {
  readonly tasks: Live<readonly Task[]>;
  readonly onToggle: (task: Task) => void;
  readonly onRemove: (task: Task) => void;
}

export function TaskList({ tasks, onToggle, onRemove }: TaskListProps) {
  return (
    <Show when={tasks().length > 0} fallback={<Text tone="muted">Nothing to do.</Text>}>
      <List.Root variant="lines">
        <For each={tasks} key={task => task.id}>
          {task => (
            <List.Item>
              <label class="task">
                <input type="checkbox" checked={task().done} onChange={() => onToggle(task())} />
                <span>{task().title}</span>
              </label>
              <Button icon="trash" aria-label={`Remove ${task().title}`} onClick={() => onRemove(task())} />
            </List.Item>
          )}
        </For>
      </List.Root>
    </Show>
  );
}
