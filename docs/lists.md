# Lists and databases

Many features are a list of items that people add to, change and remove from, stored in a database. You write the SQL, in a **repository**. Harpy does the rest.

## Editable lists

Describe one item with `schema`, in place of `state`. The feature then has the actions `add`, `update` and `remove`:

```tsx
export const Tasks = runOn.both(
  defineFeature("tasks")
    .schema(Task)
    .repository(user => tasksOf(user.id))
    .render(({ state, send }) => <TaskList tasks={state} onDone={id => send("update", { id, done: true })} />),
);
```

- **`repository`** has `load`, `save` and `delete`, and is the only part that knows the database. `save` stores a new item or replaces an old one. Write a function, as above, to give each user items of their own. Database code never reaches the browser. `examples/tasks` has one for SQLite.
- **Saving comes first.** A change shows once it is saved. If that fails, nothing has changed and the sender is told. With `runOn.both`, your own browser shows it at once and takes it back.
- **`update`** takes the id and only the fields to change. The changed item is checked against the whole schema. A field cannot be taken away, so make it nullable.
- **`validate`** is the place for a rule about the whole list, such as a limit.
- **`action`** adds your own, such as `removeDone`. What they do to the items is saved too. For the three that are there, say only what differs: `.action("remove", { agents: "always" })`. Without that, a person has to allow it when an agent removes something.
- The sender chooses the id, for example with `crypto.randomUUID()`.
- **Without a `repository`**, items live in the feature's state, which `serveApp({ database })` keeps for all servers. A repository is for one server: others see its changes only once they load the list again.
- **A rule of the database**, such as a unique name, works too: `throw new Refused("Taken")` in `save` or `delete`.
- The whole list is in memory and in every browser that shows it. For more than some thousand items, [load it page by page](#loading-a-page-at-a-time). If one message changes several items and saving stops halfway, the first ones stay saved.

## Loading a page at a time

A long list doesn't have to be in memory. Give the repository a `count` and a `get`, and let `load` take an `offset` and a `limit`:

```ts
export const orders: PagedRepository<Order, { search?: string }> = {
  load: ({ search = "", offset, limit }) =>
    sql`SELECT * FROM orders WHERE customer LIKE ${search + "%"} ORDER BY id LIMIT ${limit} OFFSET ${offset}`,
  async count({ search = "" }) {
    const [{ count }] = await sql`SELECT count(*) AS count FROM orders WHERE customer LIKE ${search + "%"}`;
    return count;
  },
  async get(id) {
    const [order] = await sql`SELECT * FROM orders WHERE id = ${id}`;
    return order;
  },
  save: order => sql`INSERT INTO orders ${sql(order)} ON CONFLICT (id) DO UPDATE SET customer = excluded.customer, total = excluded.total`,
  delete: id => sql`DELETE FROM orders WHERE id = ${id}`,
};
```

The feature stays as it is. Harpy loads what is on the screen, and only that:

```tsx
export const Orders = runOn.server(
  defineFeature("orders")
    .schema(Order)
    .repository(orders)
    .render(({ state, url }) => {
      const found = () => state({ search: url().searchParams.get("search") ?? "" });
      return (
        <>
          <p>{found().length} orders</p>
          <VirtualList each={found()}>{order => <OrderRow order={order} />}</VirtualList>
        </>
      );
    }),
);
```

- **`state()`** has all items, and `state({ search: "tea" })` those that `load` finds for it. What you can ask for is up to your repository: a search, a filter, an order.
- **What it gives you** is not an array. It has `length`, `slice(start, end)` for a list with buttons for the next page, and `get(id)` for the page of a single item. All of them are live.
- **Nothing flashes.** The page shows what was there until the new items have arrived, for up to a second.
- **Changes show everywhere.** After every message, what somebody has on the screen is loaded again, once for everybody who looks at the same part. Other features with the same `repository` follow too.
- **Many items at once** are up to the database: `.action("payAll", "Mark every order as paid").after("payAll", () => sql`UPDATE orders SET paid = true`)`. If something else changes the database, send any message, such as an action that does nothing.
- **Rules about the whole list** belong into `save`, because `validate` cannot see all items. `add`, `update` and `remove` work as before, for any item.
- **In `after` and in the callbacks of a WebSocket** there is no `state`, because they cannot wait for items to load. Ask your repository: `await orders.get(id)`.
- **Agents** page through with `offset` and `limit`, up to 100 items at a time. Say what else they can ask for: `.read({ inputSchema: OrderQuery })`. A second parameter chooses what they see of the items: `items => ...`.
- **Where it runs:** on the server, or without `runOn` for data that the browser fetches itself. `runOn.both` does not work, because it needs the whole list in the browser.
- **Keep it fast:** `load` needs an index for its order and its filters, and always the same order. A far `OFFSET` makes the database skip all rows before it, which took 14 ms for 900,000 rows in SQLite, and 90 ms in PostgreSQL together with the count. `count` runs again after changes, at most half of the time.
- **Several servers:** as with every repository, a server shows changes made by another one only when it loads the items again.

`bun run example:orders` shows a million orders.
