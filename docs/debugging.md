# Debugging

The debugging view lists every message, what it changed, and errors in views. While you [develop](apps.md#instant-reload) with `bun --hot`, the page has a button "Messages" in the lower left corner. It opens a list of the messages of all features, wherever they run, with the latest first:

- **Each line** says who sent the message, whether it was done, refused or failed, and what changed. Click it for the payload, all changes, the place and how long it took.
- **Senders** are this page, another page, an agent by its name, a feature's own connection, or another server.
- **From before you opened it**, it also shows the last messages, up to 500 for each place. Those of the page and the background are gone after a reload.
- **With `runOn.both`**, a message is one line, even though it ran twice. If the server refused what the browser had already shown, the line says so.
- **Errors** in the view of a feature are listed between the messages, with where they come from. "caught" means that an [`<ErrorBoundary>`](loading-and-errors.md#error-boundaries) shows its fallback, and "error" that nothing did, or that an event handler failed. A feature that cannot start is there too.
- **Long values are shortened**, and only the first 50 changes of a message are listed.
- **Not listed:** `createState` in a view, data that a feature keeps outside its state, such as in a database, and errors in plain views that belong to no feature. Those are in the console.

Who sees what:

- **Private states** and their messages show only on the pages of that user, and features only to people who may use them.
- **Shared states** show whole, also the parts that the page does not display. If another user sent the message, you see its name and what it changed, but not who it was, the payload, or why it was refused.
- **Errors** show only on the page where they happened, also those of the server with their full text.
- So `debug` works only while the server listens on `localhost`, and `serveApp` reports an error otherwise.

`serveApp({ debug: true })` turns it on without `bun --hot`, and `debug: false` turns it off. Without it, the app contains none of the view, and nothing is recorded. With it, a message is compared a moment after it ran, so it is not slower itself. `bun run example:agents` has it turned on.
