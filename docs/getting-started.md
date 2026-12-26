# Getting started

This takes you from a fresh clone to a feature of your own. You need [Bun](https://bun.com) (Harpy is tested with 1.5) and Git.

## 1. Create an app

```sh
git clone https://github.com/talebisinan/harpy.git
cd harpy
bun install
bun run create ../my-app

cd ../my-app
bun run dev
```

Open <http://localhost:3000>. You see a list of tasks, saved in SQLite. If port 3000 is taken, use `PORT=3001 bun run dev`.

## 2. Add a feature

Leave the app running. In a second terminal, in `my-app`:

```sh
mkdir spice
```

A feature is a file ending in `.feature.tsx`. Save this as `spice/spice.feature.tsx`:

```tsx
import { defineFeature, Refused, runOn } from "@harpy/harpy";
import { Button, Stack, Text } from "@harpy/ui";
import { z } from "zod";

const Load = z.object({ tons: z.number().int().positive() });

/** Runs on the server, so everyone sees the same total. */
export const Spice = runOn.server(
  defineFeature("spice")
    .describe("How much spice has been harvested, in tons.")
    .state(0)
    .read(total => total)
    .action("harvest", { description: "Add a load of spice", inputSchema: Load }, (total, { tons }) => {
      if (tons > 100) throw new Refused("A harvester carries 100 tons at most");
      return total + tons;
    })
    .render(({ state, send }) => (
      <Stack>
        <Text as="p">{state()} tons of spice</Text>
        <Button onClick={() => send("harvest", { tons: 10 })}>Harvest</Button>
      </Stack>
    )),
);
```

- **`state`** is the value at the start.
- **`action`** names a message, checks its payload with the schema, and returns the new state. It can refuse.
- **`render`** shows the state and sends messages. `{state()}` updates by itself.
- **`runOn.server`** keeps one state on the server. Without it, the feature runs in the background of each page.

## 3. Show it

In `index.html`, add a place for the feature below the `<main>` line:

```html
<section data-harpy-feature="spice"></section>
```

The page reloads. Press "Harvest", then open a second tab: both show the same total. The total lives in the memory of the server, so it starts over when you restart it.

The button "Messages" in the lower left corner lists every message and what it changed ([debugging](debugging.md)).

AI agents can already use your feature: at `/mcp` they get the tools `spice_harvest` and `read_spice` ([agents](agents.md)).

## 4. Check and build

Stop the app with Ctrl+C, then:

```sh
bun run typecheck
bun run build
bun run start
```

`start` serves the [production build](apps.md#production) on the same address.

## Next

- [How Harpy works](how-it-works.md)
- [Features](features.md): actions, forms and following another feature
- [Lists and databases](lists.md)
- [Structuring an app](structure.md): how to split up a feature as it grows
- [Examples](../examples): complete apps, and how to run them
- The app from the starter has a browser test in `test/`. `bun run test` needs Google Chrome.
