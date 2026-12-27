/**
 * Measures with the official runner of js-framework-benchmark, after setup.ts:
 *
 *   bun benchmarks/js-framework-benchmark/measure.ts [--frameworks harpy,solid] [--benchmarks 01,04] [--iterations 3] [--rounds 5] [--out file]
 *
 * Every round runs each framework once, in a new random order, so that drift of the machine hits none of them more than
 * the others. `--rounds` is how many whole rounds the file shall have. It is saved after each framework, with the order and
 * the load of the machine. Running again with the same file and arguments continues it, as a new sitting: a round that an
 * earlier sitting left unfinished stays as it is, and a new one is begun. Use a new file after rebuilding a framework.
 * A framework is any folder under frameworks/keyed, such as `harpy-before` that `build.ts <checkout> -before` makes. The browser is Google Chrome, or the one `HARPY_TEST_CHROME` names.
 * Where it cannot start its sandbox, as in many containers, it runs without one, and `browser` in the output says so.
 */
import { $ } from "bun";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, mkdtemp, readdir, rename, rm } from "node:fs/promises";
import { cpus, loadavg, release, tmpdir, totalmem, type } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { BENCHMARKS, FORMAT, readResults, type Results, type Run } from "./results.ts";
import { CHECKOUT } from "./setup.ts";
import { addRounds, checkContinues, commandOf } from "./sittings.ts";

const { values: options } = parseArgs({
  options: {
    frameworks: { type: "string", default: "harpy,harpy-background,solid,svelte,vue,react-hooks" },
    benchmarks: { type: "string", default: BENCHMARKS.join(",") },
    iterations: { type: "string", default: "3" },
    rounds: { type: "string", default: "5" },
    out: { type: "string", default: resolve(CHECKOUT, "../results.json") },
  },
});

const iterations = Number(options.iterations);
const rounds = Number(options.rounds);
if (!Number.isInteger(iterations) || iterations < 1 || !Number.isInteger(rounds) || rounds < 1) {
  throw new Error("--iterations and --rounds take a whole number from 1");
}
const chosen = options.benchmarks.split(",").map(prefix => {
  const id = BENCHMARKS.find(benchmark => benchmark.startsWith(prefix));
  if (prefix === "" || id === undefined) throw new Error(`No duration benchmark starts with "${prefix}"`);
  return id;
});
const names = options.frameworks.split(",");
if (new Set(names).size < names.length) throw new Error("--frameworks names one twice");
const out = resolve(options.out);
const chrome = process.env.HARPY_TEST_CHROME || (process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "/usr/bin/google-chrome");
const port = process.env.PORT || "8080";
const env = { ...process.env, PORT: port, LANG: "en_US.UTF-8" };

/** Each child leads its own process group, so that stopping it also stops the browsers it started. */
const children = new Set<ChildProcess>();
function start(args: string[], directory: string): ChildProcess {
  const child = spawn("node", args, { cwd: join(CHECKOUT, directory), env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
  children.add(child);
  child.on("exit", () => children.delete(child));
  return child;
}
function stop(): void {
  for (const child of children) {
    try {
      process.kill(-child.pid!);
    } catch {
      // It has ended already.
    }
  }
}
process.on("exit", stop);
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => process.exit(1));

/**
 * The official server, with one header added: it sends Cross-Origin-Embedder-Policy with index.html only, and then the
 * browser refuses to start a worker from a script that comes without it, as harpy-background's does.
 */
const SERVER = `
import { buildServer } from "./app.ts";
const server = buildServer();
server.addHook("onRequest", async (request, reply) => {
  if (request.url.endsWith("/worker.js")) reply.header("Cross-Origin-Embedder-Policy", "require-corp");
});
await server.listen({ port: Number(process.env.PORT) });
`;

const address = `http://localhost:${port}/ls`;
const isAnswering = () => fetch(address).then(response => response.ok, () => false);

async function startServer(): Promise<void> {
  if (await isAnswering()) throw new Error(`Port ${port} is taken. Stop that server or set PORT.`);
  const server = start(["--import", "tsx", "--input-type=module", "--eval", SERVER], "server");
  let log = "";
  server.stdout!.on("data", data => (log = (log + data).slice(-2000)));
  server.stderr!.on("data", data => (log = (log + data).slice(-2000)));
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await isAnswering()) return;
    await Bun.sleep(100);
  }
  throw new Error(`The server of js-framework-benchmark did not start.\n${log}`);
}

/** Runs the official runner and returns all it printed. */
function run(name: string, benchmarks: string[]): Promise<string> {
  const runner = start(["dist/benchmarkRunner.js", "--headless", "true", "--chromeBinary", browser, "--count", String(iterations), "--framework", `keyed/${name}`, "--benchmark", ...benchmarks], "webdriver-ts");
  let log = "";
  runner.stdout!.on("data", data => (log += data));
  runner.stderr!.on("data", data => (log += data));
  return new Promise((done, fail) => {
    runner.on("error", fail);
    runner.on("close", () => done(log));
  });
}

/** The runner takes a program but no flags for it, so a script adds the one that is needed. */
async function withoutSandbox(): Promise<string> {
  const script = join(await mkdtemp(join(tmpdir(), "harpy-bench-chrome-")), "chrome");
  await Bun.write(script, `#!/bin/sh\nexec "${chrome}" --no-sandbox "$@"\n`);
  await chmod(script, 0o755);
  return script;
}

async function save(results: Results): Promise<void> {
  await Bun.write(`${out}.part`, JSON.stringify(results, null, 2));
  await rename(`${out}.part`, out);
}

const probe = await $`${chrome} --headless=new --dump-dom about:blank`.nothrow().quiet();
const isSandboxed = !probe.stderr.toString().includes("No usable sandbox");
const browser = isSandboxed ? chrome : await withoutSandbox();

await startServer();

const listed = (await (await fetch(address)).json()) as { type: string; directory: string; frameworkVersionString: string; version?: string; versions?: Record<string, string> }[];
async function hashOfBuild(name: string): Promise<string> {
  const directory = join(CHECKOUT, "frameworks/keyed", name, "dist");
  const hash = new Bun.CryptoHasher("sha256");
  if (existsSync(directory)) {
    for (const entry of (await readdir(directory, { recursive: true, withFileTypes: true })).filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name)).sort()) {
      hash.update(await Bun.file(entry).bytes());
    }
  }
  return hash.digest("hex").slice(0, 16);
}

/** The server reads the versions from the lock files. */
const frameworks = await Promise.all(names.map(async name => {
  const found = listed.find(framework => framework.type === "keyed" && framework.directory === name);
  if (!found) throw new Error(`${CHECKOUT}/frameworks/keyed/${name} is not there or has no package.json and package-lock.json`);
  const version = found.versions ? Object.values(found.versions).join(" + ") : (found.version ?? "");
  return { name, version, build: await hashOfBuild(name), fullName: found.frameworkVersionString };
}));

const about = {
  commit: (await $`git -C ${CHECKOUT} rev-parse HEAD`.text()).trim(),
  machine: `${cpus()[0]?.model}, ${cpus().length} threads, ${Math.round(totalmem() / 2 ** 30)} GB, ${type()} ${release()}`,
  browser: (await $`${chrome} --version`.text()).trim() + (isSandboxed ? "" : " (--no-sandbox)"),
};
const fresh: Results = {
  format: FORMAT,
  ...about,
  sittings: [],
  iterations,
  benchmarks: chosen,
  frameworks: Object.fromEntries(frameworks.map(({ name, version, build }) => [name, { version, build }])),
  rounds: [],
};
const results: Results = existsSync(out) ? await readResults(out) : fresh;
checkContinues(results, fresh);

async function measure(name: string, round: number): Promise<Run> {
  const { version, fullName } = frameworks.find(framework => framework.name === name)!;
  const resultFile = (id: string) => join(CHECKOUT, "webdriver-ts/results", `${fullName}_${id}.json`);
  for (const id of chosen) await rm(resultFile(id), { force: true });
  const loadBefore = loadavg()[0]!;
  const began = performance.now();
  const log = await run(name, chosen);
  const seconds = (performance.now() - began) / 1000;
  const entry: Run = { framework: name, loadBefore, loadAfter: loadavg()[0]!, benchmarks: {} };
  const failed: string[] = [];
  for (const id of chosen) {
    // The runner also writes a file for a benchmark that failed halfway.
    const hasFailed = new RegExp(`Executing frameworks/keyed/${RegExp.escape(name)}(/\\S*)? and benchmark ${id} failed`).test(log);
    if (hasFailed || !existsSync(resultFile(id))) failed.push(id);
    else entry.benchmarks[id] = (await Bun.file(resultFile(id)).json()).values.total.values;
  }
  console.log(`round ${round}/${rounds} ${name} ${version}: ${seconds.toFixed(1)} s, load ${loadBefore.toFixed(1)} to ${entry.loadAfter.toFixed(1)}`);
  if (failed.length > 0) {
    const logFile = `${out}.${name}.log`;
    await Bun.write(logFile, log);
    console.error(`FAILED ${name}: ${failed.join(", ")}. The runner's output is in ${logFile}`);
  }
  return entry;
}

const succeeded = await addRounds(results, rounds, commandOf(process.argv.slice(2)), measure, () => save(results));
console.log(`Results are in ${out}`);
process.exit(succeeded ? 0 : 1);
