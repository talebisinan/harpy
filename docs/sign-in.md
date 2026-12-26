# Sign-in and permissions

Harpy has no sign-in of its own. Your app signs people in, and tells Harpy who sent a request:

```ts
await serveApp({
  directory: import.meta.dir,
  authenticate: request => findUser(readToken(request)), // a user with an `id`, or null for a visitor
  routes: { "/sign-in": signIn, "/sign-out": signOut },
});
```

With `authenticate`, server features are only for people who signed in. A feature or a message can say otherwise:

```tsx
export const News = runOn.server(
  defineFeature("news")
    .authorize(() => true) // visitors too
    .state([] as readonly string[])
    .action("post", { description: "Post news", inputSchema: Text, authorize: user => user?.role === "admin" }, addNews)
    .render(/* ... */),
);
```

- **Private state:** give `state` a function, such as `.state(user => loadNotes(user.id))`. Each user then has a state of their own, which their pages and agents share. It may be asynchronous. The server keeps it for five minutes after its last use and then loads it again, so save what should last in `after`. Change the time with `timeouts: { idle }`.
- **The user:** `after("add", (payload, { sender }) => ...)` finds them in `sender.user`. The function in `action` does not know the user, because it also runs in the browser.
- **Agents** have the rights of the user they work for. On `/mcp`, `authenticate` can read their `Authorization` header. `askFirst` asks only that person.
- **Signing out:** Harpy calls `authenticate` again every minute for each open page. The page starts over if somebody else is signed in, or if it gained or lost a feature. Change the interval with `timeouts: { signIn }`.
- **On the page**, the container of a feature the person may not use stays empty and has the attribute `data-harpy-forbidden`.
- **Your own fields:** declare them once, and `user.role` has a type everywhere:

```ts
declare module "@harpy/harpy" {
  interface User { readonly role: "admin" | "member" }
}
```

`authorize` works only with `runOn.server` and `runOn.both`. In the browser it would protect nothing, so Harpy reports an error. `bun run example:accounts` shows all of this.

`serveApp` listens on `localhost` only, unless you set `hostname`. Without `authenticate`, everyone who can reach the server may use every feature that has no `authorize`.
