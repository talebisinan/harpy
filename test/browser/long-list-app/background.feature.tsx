import { defineFeature, VirtualList } from "@harpy/harpy";
import { Word, Words } from "./words.ts";

/** Without a server, such as for the pages of somebody else's API. */
export const Background = defineFeature("background").route("/background").schema(Word).repository(new Words(100_000))
  .render(({ state, send }) => (
    <table>
      <VirtualList each={state}>
        {word => <tr class="word"><td>{word().text}</td><td><button onClick={() => send("remove", { id: word().id })}>Remove</button></td></tr>}
      </VirtualList>
    </table>
  ));
