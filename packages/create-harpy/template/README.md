# my-app

```sh
bun install
bun run dev        # http://localhost:3000, and every change shows as you save it
bun run test       # needs Google Chrome
bun run typecheck
bun run build      # writes the server with the whole app in it to dist/
bun run start      # runs what was built
```

| File | What it does |
| --- | --- |
| `index.html` | The page. It says where each feature goes |
| `serve.ts` | Starts the server |
| `tasks/task.ts` | What a task is, and its rules |
| `tasks/task-repository.ts` | Loads and saves tasks, in SQLite. The only code that knows the database |
| `tasks/task-views.tsx` | Plain components that know nothing about where data comes from |
| `tasks/tasks.feature.tsx` | Brings the three together |
| `test/` | Tests that use the app in a browser, like a person |

Give each subject a folder like `tasks/`. Every `*.feature.tsx` file is found by itself, and appears where `index.html` names it.

To run the app elsewhere, copy `dist/` there and start `bun dist/serve.js`. It needs Bun, but no `node_modules`. The database is a file in the folder you start it from, or where `DATABASE` says.

The guide to Harpy is in `node_modules/@harpy/harpy/docs/`, and the one to its components in `node_modules/@harpy/ui/llms.txt`.
