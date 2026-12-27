/** Reads what measure.ts saved and does the arithmetic that summary.ts and compare.ts share. */

export const BENCHMARKS = [
  "01_run1k",
  "02_replace1k",
  "03_update10th1k_x16",
  "04_select1k",
  "05_swap1k",
  "06_remove-one-1k",
  "07_create10k",
  "08_create1k-after1k_x2",
  "09_clear1k_x8",
];

/** Raised when the shape of the file changes, so that an older file is refused. */
export const FORMAT = 2;

/** With fewer rounds, not even the lowest and highest one enclose the median with 95% confidence. */
export const MIN_ROUNDS = 6;

/** One framework in one round. */
export interface Run {
  framework: string;
  /** The machine's 1-minute load. */
  loadBefore: number;
  loadAfter: number;
  /** For each benchmark the durations in ms of the iterations. */
  benchmarks: Record<string, number[]>;
}

export interface Round {
  /** Index into `sittings`. A round never spans two, so what is compared within one was measured close together. */
  sitting: number;
  order: string[];
  runs: Run[];
}

export interface Results {
  format: typeof FORMAT;
  commit: string;
  machine: string;
  browser: string;
  sittings: { date: string; command: string }[];
  iterations: number;
  benchmarks: string[];
  /** `build` is a hash of the built files, as harpy keeps its version when it is built again. */
  frameworks: Record<string, { version: string; build: string }>;
  rounds: Round[];
}

export async function readResults(path: string): Promise<Results> {
  const file = Bun.file(path);
  if (!(await file.exists())) throw new Error(`There is no results file ${path}`);
  const results: Results = await file.json().catch(() => {
    throw new Error(`${path} is not JSON`);
  });
  if (!results?.frameworks) throw new Error(`${path} has no "frameworks"`);
  if (results.format !== FORMAT || !Array.isArray(results.rounds)) {
    throw new Error(`${path} is in an old format of measure.ts, which does not tell the rounds apart well enough. Measure again, into a new file.`);
  }
  for (const { runs } of results.rounds) {
    for (const { framework, benchmarks } of runs) {
      for (const [id, durations] of Object.entries(benchmarks)) {
        if (!durations.every(duration => Number.isFinite(duration) && duration > 0)) {
          throw new Error(`${path} has a duration of ${framework} in ${id} that is not a number above 0`);
        }
      }
    }
  }
  return results;
}

const durationsIn = (round: Round, name: string, id: string) => round.runs.find(run => run.framework === name)?.benchmarks[id] ?? [];

/** The benchmarks that at least one of the named frameworks has durations for. */
export function benchmarksOf(results: Results, names: string[]): string[] {
  const ids = results.rounds.flatMap(({ runs }) => runs.filter(run => names.includes(run.framework)).flatMap(run => Object.keys(run.benchmarks).filter(id => run.benchmarks[id]!.length > 0)));
  return [...new Set(ids)].sort();
}

export function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

export function geometricMean(values: number[]): number {
  return Math.exp(values.reduce((sum, value) => sum + Math.log(value), 0) / values.length);
}

/** The median over all iterations of all rounds, or `undefined` when the framework lacks the benchmark. */
export function medianOf(results: Results, name: string, id: string): number | undefined {
  const durations = results.rounds.flatMap(round => durationsIn(round, name, id));
  return durations.length > 0 ? median(durations) : undefined;
}

/** The geometric mean of the medians, or `undefined` when a benchmark is lacking, as a mean over fewer can't be compared. */
export function meanOf(results: Results, name: string, ids: string[]): number | undefined {
  const medians = ids.map(id => medianOf(results, name, id)).filter(value => value !== undefined);
  return ids.length > 0 && medians.length === ids.length ? geometricMean(medians) : undefined;
}

/** The geometric mean of one round, or `undefined` when the round lacks a benchmark. */
export function roundMean(round: Round, name: string, ids: string[]): number | undefined {
  const durations = ids.map(id => durationsIn(round, name, id));
  return ids.length > 0 && durations.every(values => values.length > 0) ? geometricMean(durations.map(median)) : undefined;
}

export function roundMeans(results: Results, name: string, ids: string[]): number[] {
  return results.rounds.map(round => roundMean(round, name, ids)).filter(value => value !== undefined);
}

/** For each round that has both, how many times as long `name` took as `other`. Over several benchmarks: the geometric mean. */
export function ratios(results: Results, name: string, other: string, ids: string[]): number[] {
  return results.rounds.flatMap(round => {
    const own = roundMean(round, name, ids);
    const base = roundMean(round, other, ids);
    return own === undefined || base === undefined ? [] : [own / base];
  });
}

export interface Estimate {
  median: number;
  /** The 95% interval of the median, from resampling whole rounds. */
  low: number;
  high: number;
  /** The lowest and highest round. */
  min: number;
  max: number;
  rounds: number;
}

const RESAMPLES = 10_000;

/** A fixed seed, so that the same file always gives the same interval. */
function seeded(): () => number {
  let seed = 1;
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

const resampled = (values: number[], random: () => number) => median(values.map(() => values[Math.floor(random() * values.length)]!));

/** The middle 95% of many outcomes of `draw`. */
function interval(draw: () => number): { low: number; high: number } {
  const outcomes = Array.from({ length: RESAMPLES }, draw).sort((a, b) => a - b);
  return { low: outcomes[Math.floor(RESAMPLES * 0.025)]!, high: outcomes[Math.ceil(RESAMPLES * 0.975) - 1]! };
}

/** The 95% interval of the median of `after` divided by that of `before`, two separate sets of rounds. */
export function changeInterval(before: number[], after: number[]): { low: number; high: number } {
  const random = seeded();
  return interval(() => resampled(after, random) / resampled(before, random));
}

export function estimate(values: number[]): Estimate | undefined {
  if (values.length === 0) return undefined;
  const random = seeded();
  return {
    median: median(values),
    ...interval(() => resampled(values, random)),
    min: Math.min(...values),
    max: Math.max(...values),
    rounds: values.length,
  };
}

/** How much larger `value` is than `base`, in percent. */
export const percent = (value: number, base: number) => (value / base - 1) * 100;

export const signed = (change: number) => `${change > 0 ? "+" : ""}${change.toFixed(1)}%`;

export const milliseconds = (value: number) => value.toFixed(1);

export function table(header: string[], rows: string[][]): string {
  const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
  return [line(header), line(header.map((_, column) => (column === 0 ? "---" : "---:"))), ...rows.map(line)].join("\n");
}
