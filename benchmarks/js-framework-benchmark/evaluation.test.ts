import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BENCHMARKS, FORMAT, estimate, geometricMean, median, roundMeans, type Results, type Run } from "./results.ts";
import { addRounds, checkContinues, commandOf, isWhole } from "./sittings.ts";

// All numbers here are made up.

let directory: string;
beforeAll(async () => void (directory = await mkdtemp(join(tmpdir(), "harpy-evaluation-"))));
afterAll(() => rm(directory, { recursive: true, force: true }));

const RIVALS = ["solid", "svelte", "vue", "react-hooks"];
const TWO = ["01_run1k", "02_replace1k"];
/** How busy the machine is in each round: everything measured in a round takes this much longer. */
const LOADS = [1, 1.9, 1.2, 1, 1.5, 1.1, 1.3];

interface Options {
  benchmarks?: string[];
  rounds?: number;
  load?: number;
  version?: (name: string) => string;
  about?: Partial<Results>;
}

/** A file in which each framework takes `factors[name]` times as long as the others would, give or take 2%. */
function made(factors: Record<string, number | ((id: string, round: number) => number)>, { benchmarks = TWO, rounds = 7, load = 1, version = () => "1", about }: Options = {}): Results {
  const names = Object.keys(factors);
  return {
    format: FORMAT,
    commit: "c",
    machine: "made up",
    browser: "made up",
    sittings: [{ date: "2000-01-01T00:00:00.000Z", command: "test" }],
    iterations: 1,
    benchmarks,
    frameworks: Object.fromEntries(names.map(name => [name, { version: version(name), build: "b" }])),
    rounds: Array.from({ length: rounds }, (_, round) => ({
      sitting: 0,
      order: names,
      runs: names.map((name, position) => ({
        framework: name,
        loadBefore: 1,
        loadAfter: 1,
        benchmarks: Object.fromEntries(benchmarks.map((id, index) => {
          const factor = factors[name]!;
          const jitter = 1 + (((round * 7 + position * 3 + index) % 5) - 2) / 100;
          const duration = 10 * (index + 1) * LOADS[round % LOADS.length]! * load * jitter * (typeof factor === "number" ? factor : factor(id, round));
          // 04_select1k has 10 iterations more than the others.
          return [id, Array.from({ length: id === "04_select1k" ? 11 : 1 }, () => duration)];
        })),
      })),
    })),
    ...about,
  };
}

let files = 0;
async function save(results: unknown): Promise<string> {
  const path = join(directory, `${files++}.json`);
  await Bun.write(path, JSON.stringify(results));
  return path;
}

async function run(script: string, ...args: string[]): Promise<{ code: number; out: string; error: string }> {
  const child = Bun.spawn([process.execPath, join(import.meta.dir, script), ...args], { stdout: "pipe", stderr: "pipe" });
  const [out, error, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  return { code, out, error };
}

const same = { harpy: 1, solid: 1, vue: 1 };
const compare = async (now: Results, saved = made(same), ...args: string[]) => run("compare.ts", await save(now), await save(saved), ...args);
const summary = async (results: Results) => run("summary.ts", await save(results));

describe("the arithmetic", () => {
  test("medians and means worked out by hand", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([16, 4, 8, 1])).toBe(6);
    expect(geometricMean([2, 8])).toBeCloseTo(4);
    const results = made({ harpy: 1 }, { rounds: 1 });
    results.rounds[0]!.runs[0]!.benchmarks = { "01_run1k": [1, 2, 30], "02_replace1k": [8] };
    expect(roundMeans(results, "harpy", TWO)[0]).toBeCloseTo(4);
  });

  test("the interval of a median", () => {
    expect(estimate([])).toBeUndefined();
    expect(estimate([1, 1, 1, 1, 1, 1])).toMatchObject({ median: 1, low: 1, high: 1 });
    const value = estimate([0.9, 1, 1, 1, 1, 1.4])!;
    expect(value).toMatchObject({ median: 1, min: 0.9, max: 1.4, rounds: 6 });
    expect(value.low).toBeGreaterThanOrEqual(0.9);
    expect(value.high).toBeLessThanOrEqual(1.4);
    expect(estimate([0.9, 1, 1, 1, 1, 1.4])).toEqual(value);
  });
});

describe("compare.ts", () => {
  test("a machine twice as busy passes", async () => {
    const { code, out } = await compare(made(same, { load: 2 }));
    expect(out).toContain("harpy relative to solid, vue.");
    expect(out).toContain("Passed");
    expect(out).toContain("95% interval of the change");
    expect(code).toBe(0);
  });

  test("harpy alone 10% slower fails", async () => {
    const { code, out } = await compare(made({ ...same, harpy: 1.1 }, { load: 2 }));
    expect(out).toContain("FAILED: relative to solid, vue, harpy changed by +");
    expect(code).toBe(1);
  });

  test("harpy alone 10% faster passes", async () => {
    const { code, out } = await compare(made({ ...same, harpy: 0.9 }));
    expect(out).toMatch(/Passed: .* changed by -/);
    expect(code).toBe(0);
  });

  test("the limit can be set", async () => {
    expect((await compare(made({ ...same, harpy: 1.1 }), made(same), "--limit", "15")).code).toBe(0);
    expect((await compare(made(same), made(same), "--limit", "much")).code).toBe(2);
  });

  test("04_select1k, which has more values", async () => {
    const options = { benchmarks: ["01_run1k", "04_select1k"] };
    const { code, out } = await compare(made(same, options), made(same, options));
    expect(out).toContain("| 04_select1k | ");
    expect(code).toBe(0);
  });

  test("other builds of harpy are no reference", async () => {
    const both = { ...same, "harpy-before": 1 };
    const { out } = await compare(made(both), made(both));
    expect(out).toContain("relative to solid, vue.");
  });

  test("a reference library in another version is left out, and with none left nothing is compared", async () => {
    const one = await compare(made(same, { version: name => (name === "vue" ? "2" : "1") }));
    expect(one.out).toContain("Not used as a reference: vue, which is 1 in the saved file and 2 in the new one.");
    expect(one.out).toContain("relative to solid.");
    expect(one.code).toBe(0);
    const all = await compare(made(same, { version: name => (name === "harpy" ? "1" : "2") }));
    expect(all.error).toContain("Measure harpy together with at least one of solid, svelte, vue or react-hooks");
    expect(all.code).toBe(2);
  });

  test("no common library", async () => {
    const { code, error } = await compare(made({ harpy: 1 }));
    expect(error).toContain("There is no library to compare harpy with");
    expect(code).toBe(2);
  });

  test("a missing benchmark, on either side and of a reference", async () => {
    const inNew = await compare(made(same, { benchmarks: ["01_run1k"] }));
    expect(inNew.error).toContain("lacks 02_replace1k of harpy");
    expect(inNew.code).toBe(2);
    const inSaved = await compare(made(same), made(same, { benchmarks: ["01_run1k"] }));
    expect(inSaved.error).toContain("lacks 02_replace1k of harpy");
    expect(inSaved.code).toBe(2);
    const results = made(same);
    for (const round of results.rounds) delete round.runs.find(entry => entry.framework === "vue")!.benchmarks["02_replace1k"];
    const ofReference = await compare(results);
    expect(ofReference.error).toContain("lacks 02_replace1k of vue");
    expect(ofReference.code).toBe(2);
  });

  test("too few rounds, another machine or browser, an old or broken file", async () => {
    const few = await compare(made(same, { rounds: 5 }));
    expect(few.error).toContain("has 5 whole rounds");
    expect(few.code).toBe(2);
    for (const key of ["machine", "browser"] as const) {
      const { code, error } = await compare(made(same, { about: { [key]: "another" } }));
      expect(error).toContain(`the ${key} differs`);
      expect(code).toBe(2);
    }
    const old = await save({ frameworks: { harpy: { version: "1", benchmarks: { "01_run1k": [[1]] } } } });
    const file = await save(made(same));
    const refused = await run("compare.ts", file, old);
    expect(refused.error).toContain("is in an old format");
    expect(refused.code).toBe(2);
    expect((await run("summary.ts", old)).code).toBe(2);
    const broken = join(directory, "broken.json");
    await Bun.write(broken, "{");
    expect((await run("compare.ts", broken, file)).code).toBe(2);
    expect((await run("compare.ts", join(directory, "none.json"), file)).code).toBe(2);
    expect((await run("compare.ts")).code).toBe(2);
    expect((await run("compare.ts", file, file, "--unknown")).code).toBe(2);
  });
});

describe("summary.ts", () => {
  const all = (harpy: number | ((id: string, round: number) => number)) => ({ harpy, ...Object.fromEntries(RIVALS.map(name => [name, 1])) });
  const nine = { benchmarks: BENCHMARKS };

  test("says that harpy is the fastest when its interval is below every rival", async () => {
    const { code, out } = await summary(made(all(0.8), nine));
    expect(out).toContain("**harpy is the fastest** of harpy, solid, svelte, vue, react-hooks by geometric mean");
    expect(out).toContain("harpy is ahead in every benchmark");
    expect(code).toBe(0);
  });

  test("does not say it when one rival is as fast, and names the gaps", async () => {
    const results = made({ ...all(0.8), vue: (id: string) => (id === "01_run1k" ? 0.4 : 0.8) }, nine);
    const { out } = await summary(results);
    expect(out).not.toContain("harpy is the fastest");
    expect(out).toContain("**No claim that harpy leads:** the interval against vue is not below 1");
    expect(out).toContain("- 01_run1k, to vue: +");
    expect(out).not.toContain("- 01_run1k, to solid");
  });

  test("does not say it with too few rounds, a rival or a benchmark lacking", async () => {
    for (const [results, reason] of [
      [made(all(0.8), { ...nine, rounds: 3 }), "only 3 rounds against solid"],
      [made({ harpy: 0.8, solid: 1 }, nine), "svelte is not in the file"],
      [made(all(0.8)), "07_create10k was not measured"],
    ] as const) {
      const { out } = await summary(results);
      expect(out).not.toContain("harpy is the fastest");
      expect(out).toContain(reason);
    }
  });

  test("takes ratios within rounds, so that load cancels out", async () => {
    const { out } = await summary(made({ harpy: 1.5, solid: 1 }));
    expect(out).toMatch(/\| Geometric mean \| 1\.(49|50|51) \(1\.4\d to 1\.5\d\) \|/);
    expect(out).toContain("Spread of the mean between rounds");
  });

  test("tells old and new harpy apart, or not", async () => {
    const faster = (await summary(made({ harpy: 0.8, "harpy-before": 1 }))).out;
    expect(faster).toMatch(/Geometric mean: old [\d.]+ ms, new [\d.]+ ms\./);
    expect(faster).toMatch(/Change within the rounds: -(19|20|21)\.\d%/);
    expect(faster).toContain("The 95% interval of the change is wholly below 0: new harpy is faster than old.");
    const slower = (await summary(made({ harpy: 1.2, "harpy-before": 1 }))).out;
    expect(slower).toContain("new harpy is slower than old.");
    const noisy = (await summary(made({ harpy: (_, round) => (round % 2 === 0 ? 0.8 : 1.25), "harpy-before": 1 }))).out;
    expect(noisy).toContain("The 95% interval of the change reaches 0");
  });

  test("compares any page with its -before build, also without harpy in the file", async () => {
    const { out, code } = await summary(made({ "harpy-tagged": 0.8, "harpy-tagged-before": 1 }));
    expect(out).toContain("## harpy-tagged against harpy-tagged-before");
    expect(out).toMatch(/Change within the rounds: -(19|20|21)\.\d%/);
    expect(code).toBe(0);
  });

  test("names a framework that lacks a benchmark as incomplete", async () => {
    const results = made({ harpy: 1, vue: 1 });
    for (const round of results.rounds) delete round.runs[1]!.benchmarks["02_replace1k"];
    const { out, code } = await summary(results);
    expect(out).toContain("**Incomplete:** vue lacks 02_replace1k");
    expect(out).toContain("| incomplete |");
    expect(out).toContain("- 02_replace1k, to vue: not measured in the same round");
    expect(code).toBe(0);
  });
});

describe("continuing a file", () => {
  const empty = () => made(same, { rounds: 0, about: { sittings: [] } });
  const measured = (framework: string): Run => ({ framework, loadBefore: 1, loadAfter: 2, benchmarks: { "01_run1k": [1], "02_replace1k": [2] } });
  const nothing = async () => {};

  test("adds only the missing rounds, as a new sitting with its date, each in a new order", async () => {
    const results = empty();
    let seed = 1;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    await addRounds(results, 4, "first", async name => measured(name), nothing, random);
    await addRounds(results, 10, "second", async name => measured(name), nothing, random);
    expect(results.rounds.map(round => round.sitting)).toEqual([0, 0, 0, 0, 1, 1, 1, 1, 1, 1]);
    expect(results.sittings.map(sitting => sitting.command)).toEqual(["first", "second"]);
    expect(Date.parse(results.sittings[1]!.date)).toBeGreaterThan(0);
    for (const round of results.rounds) expect(round.runs.map(entry => entry.framework)).toEqual(round.order);
    expect(new Set(results.rounds.map(round => round.order.join())).size).toBeGreaterThan(2);
    await addRounds(results, 10, "third", async name => measured(name), nothing, random);
    expect(results.sittings).toHaveLength(2);
  });

  test("leaves a round that was cut off as it is and begins a new one", async () => {
    const results = empty();
    let calls = 0;
    const cut = addRounds(results, 2, "first", async name => {
      if (++calls === 3) throw new Error("cut off");
      return measured(name);
    }, nothing);
    await expect(cut).rejects.toThrow("cut off");
    await addRounds(results, 2, "second", async name => measured(name), nothing);
    expect(results.rounds.map(round => [round.sitting, round.runs.length, isWhole(results, round)])).toEqual([[0, 2, false], [1, 3, true], [1, 3, true]]);
  });

  test("stops after a round with a failure", async () => {
    const results = empty();
    const succeeded = await addRounds(results, 5, "first", async name => ({ ...measured(name), benchmarks: {} }), nothing);
    expect(succeeded).toBe(false);
    expect(results.rounds).toHaveLength(1);
  });

  test("keeps a command without the folders of this computer, also in the saved files", async () => {
    const kept = "bun benchmarks/js-framework-benchmark/measure.ts --frameworks harpy,solid --out results.json";
    expect(commandOf(["--frameworks", "harpy,solid", "--out", "/somewhere/here/results.json"])).toBe(kept);
    expect(commandOf(["--out=../there/results.json"])).toBe("bun benchmarks/js-framework-benchmark/measure.ts --out=results.json");
    for (const file of new Bun.Glob("*.json").scanSync(import.meta.dir)) {
      const { sittings } = (await Bun.file(join(import.meta.dir, file)).json()) as Results;
      for (const { command } of sittings) expect(command, file).not.toMatch(/(^|[\s=])(\.\.)?\//);
    }
  });

  test("refuses other conditions", () => {
    const file = made(same);
    expect(() => checkContinues(file, made(same))).not.toThrow();
    expect(() => checkContinues(file, made({ harpy: 1, solid: 1 }))).toThrow("was begun with --frameworks");
    expect(() => checkContinues(file, made(same, { benchmarks: ["01_run1k"] }))).toThrow("was begun with");
    expect(() => checkContinues(file, made(same, { version: () => "2" }))).toThrow("installed is 2");
    expect(() => checkContinues(file, made(same, { about: { machine: "another" } }))).toThrow("another machine");
    const rebuilt = made(same);
    rebuilt.frameworks.harpy!.build = "new";
    expect(() => checkContinues(file, rebuilt)).toThrow("harpy has been built again");
  });
});
