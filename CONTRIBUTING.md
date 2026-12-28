# Working on Harpy

```sh
bun install
bun run create ../my-app   # sets up a new app
bun run example        # one of the examples, see examples/README.md
bun run typecheck
bun run test
bun run site           # builds the website into site/dist, from README.md, docs/ and site/
bun run test:browser   # needs Google Chrome or a Chromium that HARPY_TEST_CHROME names, and HARPY_TEST_DATABASE for the tests with PostgreSQL
HARPY_TEST_BROWSER=webkit bun run test:browser   # or firefox, after `bunx playwright-core install firefox webkit`
HARPY_TEST_PHONE=1 bun run test:browser          # the screen of a phone, with taps instead of clicks
bun benchmarks/responsiveness/run.ts   # the benchmarks use the same browser as the browser tests
bun benchmarks/routes/measure.ts
bun benchmarks/long-list/measure.ts
bun benchmarks/replace-all/measure.ts
bun benchmarks/replace-all/memory.ts   # Linux and Google Chrome only
bun benchmarks/js-framework-benchmark/setup.ts   # once: clones js-framework-benchmark and builds harpy and the other libraries
bun benchmarks/js-framework-benchmark/summary.ts <results file>   # medians, and the ratio of harpy to the others
```

This one command guards against slowdowns. It builds harpy, measures it beside four other libraries and fails when harpy has become slower relative to them, so a busy computer does not count as a slowdown:

```sh
bun benchmarks/js-framework-benchmark/build.ts node_modules/.cache/harpy-bench/js-framework-benchmark && bun benchmarks/js-framework-benchmark/measure.ts --frameworks harpy,solid,svelte,vue,react-hooks --iterations 1 --rounds 6 --out /tmp/harpy-now.json && bun benchmarks/js-framework-benchmark/compare.ts /tmp/harpy-now.json
```

It takes about half an hour. On a busy computer 6 rounds can fail by chance: if the printed interval of the change reaches below the limit, run it again with `--rounds 12`, which continues the file. When it was cut off, the same command continues it; delete `/tmp/harpy-now.json` after changing harpy. The saved results it compares with are in `benchmarks/js-framework-benchmark/results.json`. It was measured with `--iterations 1`, so the command above uses that too. Replace it with the file of a measurement of a harpy you accept, and again after a new computer, kernel or browser. To measure an old and a new harpy in the same session, build the old one with `build.ts <checkout> -before` and add `harpy-before` to `--frameworks`.

After running benchmarks, put the results in [docs/benchmarks.md](docs/benchmarks.md) with the machine, browser and date.

## Website

`bun run site` makes the website in `site/dist`: the start page from `README.md`, a page for every file in `docs/`, and the showcase from `site/showcase.md`, the feature in `site/demo` and the showcase of `@harpy/ui`. A link or an image that leads nowhere stops the build. All addresses are relative, so open it from any server, such as under `/harpy/`.

A push to `main` publishes it on GitHub Pages ([workflow](.github/workflows/site.yml)). In the settings of the repository, the source of Pages has to be "GitHub Actions".

## Release

Set the new version in every `packages/*/package.json`, `README.md`, `docs/apps.md` and `packages/bun/src/agents.ts`, run `bun install`, commit and push. Then:

```sh
bun scripts/pack.ts /tmp/harpy-release
gh release create v<version> /tmp/harpy-release/*.tgz
```

## Packages

| Package | What it is for |
| --- | --- |
| [`@harpy/harpy`](packages/harpy) | What an app imports: states, features, `mount` |
| [`@harpy/bun`](packages/bun) | The server and the build, for Bun |
| [`@harpy/ui`](packages/ui/README.md) | Accessible components and a style |
| [`create-harpy`](packages/create-harpy) | Sets up a new app |
| [`reactive`](packages/reactive), [`jsx`](packages/jsx), [`dom`](packages/dom), [`bridge`](packages/bridge), [`protocol`](packages/protocol), [`debug`](packages/debug) | What the others are made of. [How Harpy works](docs/how-it-works.md) shows how they fit together |

[The documentation](docs/README.md) is for people who use Harpy.
