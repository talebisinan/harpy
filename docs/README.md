# Harpy documentation

New here? Read these in order:

1. [Getting started](getting-started.md): create an app and add your first feature
2. [Features](features.md): state, actions, views and forms
3. [Structuring an app](structure.md): how to split up a feature as it grows

## Guides

| Guide | What it covers |
| --- | --- |
| [Choosing where a feature runs](where-features-run.md) | Web Worker, main thread, server, or server and browser |
| [Loading and errors](loading-and-errors.md) | Slow networks, server-rendered first pages, hidden content and error boundaries |
| [Lists and databases](lists.md) | Lists that people can edit, stored with your own SQL, and loading long ones a page at a time |
| [Rendering large lists](large-lists.md) | `<VirtualList>`, for thousands of rows |
| [Pages and links](pages-and-links.md) | Routes, path parameters, titles and navigation |
| [Live data](live-data.md) | WebSockets and server-sent events, in both directions |
| [Sign-in and permissions](sign-in.md) | Connecting your sign-in, private state, and who can do what |
| [AI agents](agents.md) | What agents can see and do, through MCP and WebMCP |
| [UI components](components.md) | Dialogs, menus, tabs and more, with an optional style |
| [UI components compared](ui-comparison.md) | `@harpy/ui` next to React Aria, Radix and Ark UI, and what it lacks |
| [Development and builds](apps.md) | Existing projects, reload on save, production builds and your own server |
| [Multiple servers](several-servers.md) | Sharing state through PostgreSQL |
| [Debugging](debugging.md) | A list of every action and what it changed |

## Reference

- [API overview](api.md): everything you can import, in one table
- [How Harpy works](how-it-works.md): what happens between a click and the updated page
- [Benchmarks](benchmarks.md): results, and how to repeat them

The [examples](../examples) are complete apps to read and run.
