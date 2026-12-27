/**
 * Prints the results of measure.ts as Markdown: medians, and the ratio of harpy to each of the other frameworks.
 *
 *   bun benchmarks/js-framework-benchmark/summary.ts <file>
 *
 * Ratios are taken within each round, so that load which hits a whole round cancels out. Given is the median ratio
 * over the rounds, with a 95% interval from resampling whole rounds.
 */
import {
  BENCHMARKS, MIN_ROUNDS, benchmarksOf, estimate, meanOf, median, medianOf, milliseconds, percent, ratios, readResults, roundMean, roundMeans, signed, table,
  type Estimate,
} from "./results.ts";

/** harpy is called the fastest only with all of these in the file. */
const RIVALS = ["solid", "svelte", "vue", "react-hooks"];

const [file, ...rest] = process.argv.slice(2);
if (file === undefined || rest.length > 0) {
  console.error("Usage: summary.ts <results file>");
  process.exit(2);
}
const results = await readResults(file).catch((error: Error) => {
  console.error(error.message);
  process.exit(2);
});

const names = Object.keys(results.frameworks);
const ids = benchmarksOf(results, names);
const cell = (value: number | undefined) => (value === undefined ? "missing" : milliseconds(value));
const range = (values: number[]) => (values.length === 0 ? "no whole round" : `${milliseconds(Math.min(...values))} to ${milliseconds(Math.max(...values))} (${values.length})`);
const loads = results.rounds.flatMap(({ runs }) => runs.flatMap(run => [run.loadBefore, run.loadAfter]));

console.log(`Measured ${results.sittings.map(sitting => sitting.date).join(", ")} on ${results.machine}, ${results.browser}`);
if (loads.length > 0) console.log(`${results.sittings.length} sitting(s), ${results.rounds.length} round(s), 1-minute load ${Math.min(...loads).toFixed(1)} to ${Math.max(...loads).toFixed(1)}\n`);
console.log("Medians in ms, lower is better.\n");
console.log(table(["Benchmark", ...names], [
  ...ids.map(id => [id, ...names.map(name => cell(medianOf(results, name, id)))]),
  ["Geometric mean", ...names.map(name => {
    const mean = meanOf(results, name, ids);
    return mean === undefined ? "incomplete" : milliseconds(mean);
  })],
  ["Spread of the mean between rounds: lowest to highest (rounds)", ...names.map(name => range(roundMeans(results, name, ids)))],
]));

for (const name of names) {
  const lacking = ids.filter(id => medianOf(results, name, id) === undefined);
  if (lacking.length > 0) console.log(`\n**Incomplete:** ${name} lacks ${lacking.join(", ")}, so it has no geometric mean.`);
}

const change = (value: Estimate) => `${signed((value.median - 1) * 100)}, 95% interval ${signed((value.low - 1) * 100)} to ${signed((value.high - 1) * 100)}`;

const others = names.filter(name => name !== "harpy");
if (results.frameworks.harpy === undefined) console.log("\nThere is no harpy in this file, so there are no ratios.");
else if (others.length > 0) report();

for (const name of names) if (results.frameworks[`${name}-before`] !== undefined) compareWithBefore(name);

function report(): void {
  const to = (other: string, over: string[]) => estimate(ratios(results, "harpy", other, over));
  const two = (value: number) => value.toFixed(2);
  const ratio = (value: Estimate | undefined) => (value === undefined ? "n/a" : `${two(value.median)} (${two(value.low)} to ${two(value.high)})`);
  const isAhead = (value: Estimate | undefined) => value !== undefined && value.rounds >= MIN_ROUNDS && value.high < 1;

  console.log("\nRatio of harpy's time to each framework's: median over the rounds (95% interval). Below 1, harpy is faster.\n");
  console.log(table(["Benchmark", ...others.map(name => `to ${name}`)], [
    ...ids.map(id => [id, ...others.map(name => ratio(to(name, [id])))]),
    ["Geometric mean", ...others.map(name => ratio(to(name, ids)))],
    ["Geometric mean, lowest to highest round (rounds)", ...others.map(name => {
      const value = to(name, ids);
      return value === undefined ? "n/a" : `${two(value.min)} to ${two(value.max)} (${value.rounds})`;
    })],
  ]));
  const fewest = Math.min(...others.map(name => to(name, ids)?.rounds ?? 0));
  if (fewest < MIN_ROUNDS) console.log(`\n**Too few rounds** (${fewest}, needed are ${MIN_ROUNDS}): the intervals are not to be relied on.`);

  // Other builds of harpy are not competitors.
  const libraries = others.filter(name => !name.startsWith("harpy"));
  const gaps = ids.flatMap(id => libraries.flatMap(name => {
    const value = to(name, [id]);
    if (isAhead(value)) return [];
    return [`- ${id}, to ${name}: ${value === undefined ? "not measured in the same round" : change(value)}`];
  }));
  if (libraries.length > 0) console.log(gaps.length > 0 ? `\nWhere harpy is not ahead (+ means that harpy takes longer):\n\n${gaps.join("\n")}` : "\nharpy is ahead in every benchmark of every library here.");

  const reasons = [
    ...RIVALS.filter(name => results.frameworks[name] === undefined).map(name => `${name} is not in the file`),
    ...BENCHMARKS.filter(id => !ids.includes(id)).map(id => `${id} was not measured`),
    ...RIVALS.filter(name => results.frameworks[name] !== undefined && !isAhead(to(name, ids))).map(name => {
      const value = to(name, ids);
      if (value === undefined) return `no round has all benchmarks of harpy and ${name}`;
      if (value.rounds < MIN_ROUNDS) return `only ${value.rounds} rounds against ${name}`;
      return `the interval against ${name} is not below 1 (${percent(value.median, 1).toFixed(1)}%)`;
    }),
  ];
  console.log(reasons.length === 0
    ? `\n**harpy is the fastest** of harpy, ${RIVALS.join(", ")} by geometric mean: its interval is below every one of them.`
    : `\n**No claim that harpy leads:** ${reasons.join("; ")}.`);
}

/** What `name` changed against the same page built with the older harpy, whose name ends in `-before`. */
function compareWithBefore(name: string): void {
  const before = `${name}-before`;
  const value = estimate(ratios(results, name, before, ids));
  console.log(`\n## ${name} against ${before}\n`);
  if (value === undefined) console.log("No round has all benchmarks of both, so there is nothing to compare.");
  else {
    const paired = results.rounds.filter(round => roundMean(round, name, ids) !== undefined && roundMean(round, before, ids) !== undefined);
    const mean = (framework: string) => milliseconds(median(paired.map(round => roundMean(round, framework, ids)!)));
    console.log(`Geometric mean: old ${mean(before)} ms, new ${mean(name)} ms.`);
    console.log(`Change within the rounds: ${change(value)}.`);
    console.log(`Spread between rounds: ${signed((value.min - 1) * 100)} to ${signed((value.max - 1) * 100)} (${value.rounds} rounds).`);
    if (value.rounds < MIN_ROUNDS) console.log(`Too few rounds to rely on the interval of the change.`);
    else if (value.high < 1) console.log("The 95% interval of the change is wholly below 0: new harpy is faster than old. The size of the change is not compared with the spread.");
    else if (value.low > 1) console.log("The 95% interval of the change is wholly above 0: new harpy is slower than old. The size of the change is not compared with the spread.");
    else console.log("The 95% interval of the change reaches 0: no difference between old and new harpy is shown.");
  }
}
