# Structuring an app

Start a feature in one file. Split it when it gets hard to read, one step at a time.

## 1. One file

If the state, the actions and the view fit on a screen, keep them together:

```tsx
// counter.feature.tsx
export const Counter = defineFeature("counter")
  .state(0)
  .action("increment", "Add one", count => count + 1)
  .render(({ state, send }) => <button onClick={() => send("increment")}>{state()}</button>);
```

## 2. A folder for each feature

A feature with rules, a database and more than a few elements gets a folder. This is [`examples/tasks`](../examples/tasks), and an app from `bun run create` looks the same:

```
tasks/
  task.ts              what a task is, and its rules
  task-repository.ts   loads and saves tasks, with SQL
  task-views.tsx       components that show tasks
  tasks.feature.tsx    connects the three
```

Each file knows little about the others:

- **`task.ts`** is a schema. It is used for forms, for actions and for AI agents.
- **`task-repository.ts`** is the only file with SQL. Code for the database never reaches the browser.
- **`task-views.tsx`** has plain components. They get values and callbacks, and don't know about actions.
- **`tasks.feature.tsx`** says which data the feature has, and what happens when somebody clicks.

A component takes the live value and says what happened:

```tsx
// task-views.tsx
interface TaskListProps {
  readonly tasks: Live<readonly Task[]>;
  readonly onRemove: (task: Task) => void;
}
```

The feature turns that into an action:

```tsx
// tasks.feature.tsx
<TaskList tasks={state} onRemove={({ id }) => send("remove", { id })} />
```

## 3. Several features

Give each its own folder, and say in `index.html` where it appears:

```html
<nav data-harpy-feature="menu"></nav>
<main data-harpy-routes></main>
```

Harpy finds every file that ends in `.feature.tsx`, so there is no list of features to maintain. Two features can share a repository, as the list and the page of a single order do in [`examples/orders`](../examples/orders). To show the state of another feature, [follow it](features.md#following-another-feature).

## Rules of thumb

- **Keep rules out of views.** Put them in the schema, in an action or in `validate`, where they also apply to AI agents.
- **Use `createState` only for the view**, such as half-typed text or an open menu. Everything else belongs in the state of the feature.
- **All features in one file run in the same place.** Use separate files for features that run in different places.
- **Don't split early.** A short feature is easier to read in one file.
