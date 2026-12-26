import { defineFeature, ErrorBoundary, runOn, VirtualList } from "@harpy/harpy";
import { failingWords, serverWords, Word, WordQuery } from "./words.ts";

export const Server = runOn.server(
  defineFeature("server").route("/").schema(Word).repository(serverWords)
    .read({ inputSchema: WordQuery }, words => words.map(({ text }) => text))
    .render(({ state }) => (
      <>
        <p id="count">{state().length}</p>
        <VirtualList each={state}>{word => <div class="word">{word().text}</div>}</VirtualList>
      </>
    )),
);

/** Pages with buttons, as a list of a few rows at a time. */
export const Pager = runOn.server(
  defineFeature("pager").route("/pager/:page").schema(Word).repository(serverWords)
    .render(({ state, params }) => {
      const start = () => Number(params().page) * 5;
      return (
        <>
          <p id="shown">{state({ search: "9" }).slice(start(), start() + 5).map(({ text }) => text).join(", ")}</p>
          <a href={`/pager/${Number(params().page) + 1}`}>Next</a>
        </>
      );
    }),
);

export const Failing = runOn.server(
  defineFeature("failing").route("/failing").schema(Word).repository(failingWords)
    .render(({ state }) => (
      <ErrorBoundary fallback={(_, retry) => <button onClick={retry}>Try again</button>}>
        <VirtualList each={state}>{word => <div class="word">{word().text}</div>}</VirtualList>
      </ErrorBoundary>
    )),
);

export const WithRule = runOn.server(
  defineFeature("rule").route("/rule").schema(Word).repository(failingWords)
    // @ts-expect-error The types say so too, but nobody has to check them.
    .validate(() => {})
    .render(() => <p>Never shows</p>),
);
