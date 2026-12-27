/** How measure.ts fills a results file, round by round, over as many sittings as it takes. */
import { basename } from "node:path";
import type { Results, Round, Run } from "./results.ts";

type About = Pick<Results, "commit" | "machine" | "browser" | "iterations" | "benchmarks" | "frameworks">;

/** Refuses to continue `results` under other conditions, as its rounds could not be compared with the new ones. */
export function checkContinues(results: Results, now: About): void {
  for (const key of ["commit", "machine", "browser"] as const) {
    if (results[key] !== now[key]) throw new Error(`The file was measured with another ${key}: ${results[key]}. Use another --out.`);
  }
  const sorted = (list: string[]) => list.toSorted().join(",");
  const names = Object.keys(results.frameworks);
  if (sorted(names) !== sorted(Object.keys(now.frameworks)) || sorted(results.benchmarks) !== sorted(now.benchmarks) || results.iterations !== now.iterations) {
    throw new Error(`The file was begun with --frameworks ${names} --benchmarks ${results.benchmarks} --iterations ${results.iterations}. Continue it with these, or use another --out.`);
  }
  for (const [name, { version, build }] of Object.entries(now.frameworks)) {
    const before = results.frameworks[name]!;
    if (before.version !== version) throw new Error(`The file has ${name} ${before.version}, installed is ${version}. Use another --out.`);
    if (before.build !== build) throw new Error(`${name} has been built again since the file was begun. Use another --out.`);
  }
}

/** The command to keep with a sitting, from measure.ts's arguments. Results get published, so it names no folders of this computer. */
export function commandOf(args: string[]): string {
  const kept = args.map((arg, index) => (args[index - 1] === "--out" ? basename(arg) : arg.startsWith("--out=") ? `--out=${basename(arg.slice(6))}` : arg));
  return ["bun benchmarks/js-framework-benchmark/measure.ts", ...kept].join(" ");
}

function shuffled<T>(list: T[], random: () => number): T[] {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other]!, copy[index]!];
  }
  return copy;
}

export function isWhole(results: Results, round: Round): boolean {
  return Object.keys(results.frameworks).every(name => results.benchmarks.every(id => round.runs.some(run => run.framework === name && (run.benchmarks[id]?.length ?? 0) > 0)));
}

/**
 * Adds rounds until `results` has `rounds` whole ones. `measure` runs one framework, `save` is called after each.
 * Stops after a round in which `measure` returned less than all benchmarks, and returns whether there was none.
 */
export async function addRounds(
  results: Results,
  rounds: number,
  command: string,
  measure: (framework: string, roundNumber: number) => Promise<Run>,
  save: () => Promise<void>,
  random = Math.random,
): Promise<boolean> {
  const whole = () => results.rounds.filter(round => isWhole(results, round)).length;
  let sitting: number | undefined;
  while (whole() < rounds) {
    sitting ??= results.sittings.push({ date: new Date().toISOString(), command }) - 1;
    const round: Round = { sitting, order: shuffled(Object.keys(results.frameworks), random), runs: [] };
    const number = whole() + 1;
    results.rounds.push(round);
    for (const framework of round.order) {
      round.runs.push(await measure(framework, number));
      await save();
    }
    if (!isWhole(results, round)) return false;
  }
  return true;
}
