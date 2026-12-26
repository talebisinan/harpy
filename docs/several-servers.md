# Multiple servers

To run an app on several servers, give all of them the same PostgreSQL database. They then share the state of every server feature:

```ts
await serveApp({ directory: import.meta.dir, database: process.env.DATABASE_URL });
```

Every accepted message goes into the database, and all servers apply it in the same order. So a restart loses nothing, and rules in `action` and `validate` hold across servers. Harpy creates two tables, `harpy_states` and `harpy_entries`.

- **`state` is only the first one.** After that, the state comes from the database. Changing the start value in your code changes nothing for a state that exists.
- **The function in `action` runs on every server**, so it must depend on nothing but its arguments: no clock, no randomness. `after` happens once, on the server that accepted the message. If that server stops in between, the change stays and `after` may not have finished.
- **State and payloads have to be plain JSON**, so no dates or maps. Harpy reports an error otherwise.
- **Each message waits for one write.** Messages for the same state go one after the other. If the database is down, messages that change something fail and the page is told.
- **Changing the shape of a state** needs care: entries of the last day may be applied again by your new code. Update all servers at about the same time.
- Agents that need a person's yes only reach pages connected to the same server. Send a person's agent and pages to one server if you use `askFirst`.
