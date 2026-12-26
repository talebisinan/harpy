import { computed, defineFeature, For } from "@harpy/harpy";
import { books } from "./book.ts";

/** What somebody searches for is in the address, so they can share it and go back to it. */
export const Search = defineFeature("search")
  .describe("Finds books by name, such as /search?name=7")
  .route("/search")
  .title("Search")
  .render(({ url, navigate }) => {
    const wanted = computed(() => url().searchParams.get("name") ?? "");
    const found = computed(() => books.filter(({ name }) => name.toLowerCase().includes(wanted().toLowerCase())));
    return (
      <>
        <h1>Search</h1>
        <input
          type="search" aria-label="Name" value={wanted}
          onInput={({ value }) => navigate(`?name=${encodeURIComponent(value ?? "")}`, { history: "replace" })}
        />
        <p>{found().length} found</p>
        <ul>
          <For each={found} key={({ id }) => id}>
            {book => <li><a href={`/books/${book().id}`}>{book().name}</a></li>}
          </For>
        </ul>
      </>
    );
  });
