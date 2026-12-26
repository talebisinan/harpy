import { defineFeature, For, runOn } from "@harpy/harpy";
import { books, type Book } from "./book.ts";

const findIn = (all: readonly Book[], id: string) => all.find(book => book.id === id);

export const Books = runOn.both(
  defineFeature("books")
    .describe("All books")
    .route("/books")
    .title("All books")
    .state(books)
    .render(({ state }) => (
      <>
        <h1>All books</h1>
        <ul>
          <For each={state} key={book => book.id}>
            {book => <li><a href={`/books/${book().id}`}>{book().name}</a></li>}
          </For>
        </ul>
      </>
    )),
);

/** Has no state of its own: it shows what `Books` has. */
export const OneBook = runOn.both(
  defineFeature("book")
    .describe("One book and its notes")
    .route("/books/:id")
    .follow("books", Books)
    .title(({ books, params }) => findIn(books(), params().id)?.name ?? "Unknown book")
    .render(({ books, params }) => {
      const book = () => findIn(books(), params().id);
      return (
        <>
          <h1>{book()?.name ?? "Unknown book"}</h1>
          <p>{book()?.notes}</p>
          <a href={`/books/${Number(params().id) + 1}`}>Next</a>
        </>
      );
    }),
);
