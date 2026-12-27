/**
 * Guards against slowdowns by comparing new results with saved ones:
 *
 *   bun benchmarks/js-framework-benchmark/compare.ts <new file> [saved file] [--limit percent] [--framework name]
 *
 * Milliseconds of two sessions can't be compared, as a busier machine makes everything slower. So in each round harpy's
 * geometric mean is divided by that of the reference libraries: all that both files have in the same version. What is
 * compared is the median of that ratio.
 *
 * Exits with 1 when the ratio has grown by more than the limit, with 2 when the two files can't be compared, and with 0
 * otherwise.
 */
import { join } from "node:path";
import { parseArgs } from "node:util";
import { MIN_ROUNDS, benchmarksOf, changeInterval, geometricMean, median, medianOf, milliseconds, percent, readResults, roundMean, signed, table, type Results } from "./results.ts";

/** In percent: below a real slowdown of 10%. On a busy machine 6 rounds vary by more than that, so check the interval of a failure with more rounds. */
const DEFAULT_LIMIT = 8;

/** For each round that has all of them, the time of `name` divided by the geometric mean of the references'. */
function relative(results: Results, name: string, references: string[], ids: string[]): number[] {
  return results.rounds.flatMap(round => {
    const own = roundMean(round, name, ids);
    const others = references.map(reference => roundMean(round, reference, ids)).filter(value => value !== undefined);
    return own === undefined || others.length < references.length ? [] : [own / geometricMean(others)];
  });
}

async function compare(): Promise<number> {
  const { values: options, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      limit: { type: "string", default: String(DEFAULT_LIMIT) },
      framework: { type: "string", default: "harpy" },
    },
  });
  const [newFile, savedFile = join(import.meta.dir, "results.json"), ...rest] = positionals;
  if (newFile === undefined || rest.length > 0) throw new Error("Usage: compare.ts <new file> [saved file] [--limit percent] [--framework name]");
  const limit = Number(options.limit);
  if (options.limit.trim() === "" || !Number.isFinite(limit) || limit < 0) throw new Error("--limit takes a number from 0");

  const saved = await readResults(savedFile);
  const now = await readResults(newFile);
  for (const key of ["machine", "browser"] as const) {
    if (saved[key] !== now[key]) throw new Error(`The numbers can't be compared, as the ${key} differs: saved "${saved[key]}", new "${now[key]}"`);
  }
  const name = options.framework;
  const files = [[saved, savedFile], [now, newFile]] as const;
  for (const [results, file] of files) {
    if (results.frameworks[name] === undefined) throw new Error(`${file} has no framework ${name}`);
  }
  const ids = [...new Set(files.flatMap(([results]) => benchmarksOf(results, [name])))].sort();
  if (ids.length === 0) throw new Error(`There are no durations of ${name}`);

  // Other builds of harpy are no reference, as they change with harpy.
  const shared = Object.keys(saved.frameworks).filter(other => other !== name && !other.startsWith("harpy") && now.frameworks[other] !== undefined);
  const references = shared.filter(other => saved.frameworks[other]!.version === now.frameworks[other]!.version);
  for (const other of shared.filter(other => !references.includes(other))) {
    console.log(`Not used as a reference: ${other}, which is ${saved.frameworks[other]!.version} in the saved file and ${now.frameworks[other]!.version} in the new one.`);
  }
  if (references.length === 0) {
    throw new Error(`There is no library to compare ${name} with. Measure ${name} together with at least one of solid, svelte, vue or react-hooks, in the same version in both files.`);
  }
  for (const [results, file] of files) {
    for (const framework of [name, ...references]) {
      const lacking = ids.filter(id => medianOf(results, framework, id) === undefined);
      if (lacking.length > 0) throw new Error(`${file} lacks ${lacking.join(", ")} of ${framework}`);
    }
  }
  const [before, after] = files.map(([results, file]) => {
    const values = relative(results, name, references, ids);
    if (values.length < MIN_ROUNDS) throw new Error(`${file} has ${values.length} whole rounds of ${[name, ...references].join(", ")}, needed are ${MIN_ROUNDS}. Measure with --rounds ${MIN_ROUNDS} or more.`);
    return values;
  }) as [number[], number[]];

  console.log(`${name} relative to ${references.join(", ")}. Ratios within each round, median over the rounds (${before.length} saved, ${after.length} new). + means slower, - faster.\n`);
  const row = (label: string, old: number[], values: number[]) => [label, median(old).toFixed(3), median(values).toFixed(3), signed(percent(median(values), median(old)))];
  console.log(table(["Benchmark", "Saved ratio", "New ratio", "Change"], [
    ...ids.map(id => row(id, relative(saved, name, references, [id]), relative(now, name, references, [id]))),
    row("Geometric mean", before, after),
  ]));
  const own = (results: Results) => milliseconds(median(results.rounds.map(round => roundMean(round, name, ids)).filter(value => value !== undefined)));
  console.log(`\nIn ms, which includes the load of the machine: ${own(saved)} saved, ${own(now)} new.`);
  const spread = (values: number[]) => `${signed(percent(Math.min(...values), median(values)))} to ${signed(percent(Math.max(...values), median(values)))}`;
  console.log(`Spread of the ratio between rounds: ${spread(before)} saved, ${spread(after)} new.`);

  const change = percent(median(after), median(before));
  const { low, high } = changeInterval(before, after);
  console.log(`95% interval of the change, from resampling whole rounds: ${signed((low - 1) * 100)} to ${signed((high - 1) * 100)}.`);
  // The margin keeps a change of exactly the limit from failing by a rounding error.
  const isTooSlow = change > limit + 1e-9;
  console.log(`\n${isTooSlow ? "FAILED" : "Passed"}: relative to ${references.join(", ")}, ${name} changed by ${signed(change)}, the limit is +${limit}%.`);
  return isTooSlow ? 1 : 0;
}

// Without this an error would exit with 1, which means "slower".
process.exitCode = await compare().catch((error: Error) => {
  console.error(error.message);
  return 2;
});
