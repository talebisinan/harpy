/**
 * Gets js-framework-benchmark ready to measure harpy beside solid, svelte, vue and react:
 *
 *   bun benchmarks/js-framework-benchmark/setup.ts [checkout]
 *
 * A checkout that is already there is not cloned again, so that versions saved in it, like `harpy-before`, stay.
 */
import { $ } from "bun";
import { existsSync } from "node:fs";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export const CHECKOUT = resolve(import.meta.dir, "../../node_modules/.cache/harpy-bench/js-framework-benchmark");

const REPOSITORY = "https://github.com/krausest/js-framework-benchmark";
const COMMIT = "b1b9f732a174c03f5bc9ecc8b1aeec89ff04b144";
/** `react-hooks` is the plain hooks version of React. */
const LIBRARIES = ["solid", "svelte", "vue", "react-hooks"];

async function setup(checkout: string): Promise<void> {
  if (!existsSync(join(checkout, ".git"))) {
    await $`git init -q ${checkout}`;
    await $`git -C ${checkout} fetch -q --depth 1 ${REPOSITORY} ${COMMIT}`;
    await $`git -C ${checkout} checkout -q FETCH_HEAD`;
  }
  const commit = (await $`git -C ${checkout} rev-parse HEAD`.text()).trim();
  if (commit !== COMMIT) throw new Error(`${checkout} is at ${commit}, not at ${COMMIT}. Move it away and run this again.`);

  // The runner drives the installed browser, so none has to be downloaded.
  const env = { ...process.env, CHROMEDRIVER_SKIP_DOWNLOAD: "true", PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: "1", PUPPETEER_SKIP_DOWNLOAD: "1" };
  const install = (directory: string) => $`npm ci --no-audit --no-fund`.cwd(directory).env(env);
  await install(join(checkout, "server"));
  await install(join(checkout, "webdriver-ts"));
  await $`npm run compile`.cwd(join(checkout, "webdriver-ts"));

  // Built outside the checkout: react's webpack config skips every path that has `node_modules` in it, so there it compiles nothing.
  const scratch = await mkdtemp(join(tmpdir(), "harpy-bench-"));
  for (const library of LIBRARIES) {
    const source = join(checkout, "frameworks/keyed", library);
    const copy = join(scratch, library);
    const skipped = [join(source, "dist"), join(source, "node_modules")];
    await cp(source, copy, { recursive: true, filter: path => !skipped.includes(path) });
    await install(copy);
    await $`npm run build-prod`.cwd(copy);
    await rm(join(source, "dist"), { recursive: true, force: true });
    await cp(join(copy, "dist"), join(source, "dist"), { recursive: true });
  }
  await rm(scratch, { recursive: true, force: true });

  await $`bun ${join(import.meta.dir, "build.ts")} ${checkout}`;
}

if (import.meta.main) await setup(resolve(process.argv[2] ?? CHECKOUT));
