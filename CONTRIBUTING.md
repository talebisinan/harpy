# Working on Harpy

```sh
bun install
bun run create ../my-app   # sets up a new app
bun run example        # one of the examples, see examples/README.md
bun run typecheck
bun run test
bun run test:browser   # needs Google Chrome or a Chromium that HARPY_TEST_CHROME names, and HARPY_TEST_DATABASE for the tests with PostgreSQL
HARPY_TEST_BROWSER=webkit bun run test:browser   # or firefox, after `bunx playwright-core install firefox webkit`
HARPY_TEST_PHONE=1 bun run test:browser          # the screen of a phone, with taps instead of clicks
bun benchmarks/responsiveness/run.ts   # the benchmarks use the same browser as the browser tests
bun benchmarks/routes/measure.ts
bun benchmarks/long-list/measure.ts
bun benchmarks/replace-all/measure.ts
bun benchmarks/replace-all/memory.ts   # Linux and Google Chrome only
bun benchmarks/js-framework-benchmark/build.ts <checkout of js-framework-benchmark>
```

After running benchmarks, put the results in [docs/benchmarks.md](docs/benchmarks.md) with the machine, browser and date.

## Packages

| Package | What it is for |
| --- | --- |
| [`@harpy/harpy`](packages/harpy) | What an app imports: states, features, `mount` |
| [`@harpy/bun`](packages/bun) | The server and the build, for Bun |
| [`@harpy/ui`](packages/ui/README.md) | Accessible components and a style |
| [`create-harpy`](packages/create-harpy) | Sets up a new app |
| [`reactive`](packages/reactive), [`jsx`](packages/jsx), [`dom`](packages/dom), [`bridge`](packages/bridge), [`protocol`](packages/protocol), [`debug`](packages/debug) | What the others are made of. [How Harpy works](docs/how-it-works.md) shows how they fit together |

[The documentation](docs/README.md) is for people who use Harpy.
