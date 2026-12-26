import { defineFeature } from "@harpy/harpy";
import { Late, Pointer } from "./page.feature.tsx";
import type { Book } from "./book.ts";
import { Books } from "./books.feature.tsx";

const done = (all: readonly Book[]) => all.filter(({ status }) => status === "done").length;

/** On every page, and shown twice. */
export const Menu = defineFeature("menu")
  .follow("books", Books)
  .render(({ books }) => <p>Menu: {books().length} books, {done(books())} done</p>);

export const Home = defineFeature("home").route("/").render(() => <h1>Home</h1>);

export const Detail = defineFeature("detail")
  .route("/books/:id")
  .follow("books", Books)
  .title(({ books, params }) => `${params().id} of ${books().length}`)
  .render(({ books, params }) => {
    const status = () => books().find(({ id }) => id === params().id)?.status ?? "unknown";
    return <h1>Book {params().id} is {status()}</h1>;
  });

/** Follows features of the page from the background, one of them before the page has shown it. */
export const Status = defineFeature("status")
  .follow("pointer", Pointer)
  .follow("late", Late)
  .render(({ pointer, late }) => <p>Status: pointer at {pointer()}, late {late()}</p>);

/** Nothing but the view of `Count` ever uses it. */
export const Quiet = defineFeature("quiet").state("quiet").action("shout", "Become loud", () => "loud");

export const Count = defineFeature("count")
  .follow("quiet", Quiet)
  .render(({ quiet, send }) => <p>Quiet is {quiet()} <button onClick={() => send(Quiet, "shout")}>Shout</button></p>);
