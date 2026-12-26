import { defineFeature, For, runOn } from "@harpy/harpy";
import { z } from "zod";

const Text = z.string().trim().min(1).max(200);

/** Everyone may read the news, also without signing in. Only admins may post. */
export const News = runOn.server(
  defineFeature("news")
    .describe("News for everyone.")
    .authorize(() => true)
    .state(["Harpy has sign-in checks"] as readonly string[])
    .read(news => news)
    .action("post", { description: "Post news", inputSchema: Text, authorize: user => user?.role === "admin" }, (news, text) => [...news, text])
    .render(({ state, send }) => (
      <section>
        <h2>News</h2>
        <ul>
          <For each={state} key={text => text}>{text => <li>{text}</li>}</For>
        </ul>
        <button onClick={() => send("post", "Hello from the button")}>Post</button>
      </section>
    )),
);
