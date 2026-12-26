import { createState, defineFeature, openEventSource, openWebSocket, Show } from "@harpy/harpy";
import { PORT } from "./address.ts";

function Listener() {
  const news = createState<readonly string[]>([]);
  openEventSource("/events", (text, { type }) => news.update(all => [...all, `${type}:${text}`]));
  const socket = openWebSocket(`ws://localhost:${PORT}/view`, {});
  return <p>{socket.status()} {news().join(" ")}</p>;
}

export const View = defineFeature("view").render(() => {
  const isShown = createState(true);
  return (
    <section>
      <button onClick={() => isShown.update(shown => !shown)}>Toggle</button>
      <Show when={isShown}><Listener /></Show>
    </section>
  );
});
