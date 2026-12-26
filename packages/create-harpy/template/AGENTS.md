# For AI agents

This app uses Harpy, which is not React. Before you write code, read:

- `node_modules/@harpy/harpy/README.md`: what Harpy is, and the list of its documentation
- `node_modules/@harpy/harpy/docs/features.md`, `lists.md` and `where-features-run.md`: features, state, messages, databases, where code runs
- `node_modules/@harpy/ui/llms.txt`: components and styles, with a page for each in `reference/`

Rules of this app:

- A component runs once. In JSX, a call such as `{count()}` is live. There are no hooks.
- State changes only through the messages of a feature. View-only state uses `createState` inside `render`.
- Keep rules in the schema or in `validate`, database code in a repository, and views free of both.
- Put an `<ErrorBoundary fallback>` around a part of a view that can fail without the rest.
- Test with a browser in `test/`. There are no unit tests.
- Run `bun run typecheck` and `bun run test` when you are done.

`bun run build` writes the app to `dist/`, and `bun run start` runs what was built. Files that server code reads by path are not part of a build.

While `bun run dev` runs, saved changes show at once, and a problem in the code shows on the page and in the terminal. The button "Messages" on the page lists what every message changed.
