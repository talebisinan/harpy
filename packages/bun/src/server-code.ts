import { tmpdir } from "node:os";
import { join } from "node:path";

const signal = join(tmpdir(), `harpy-${process.pid}.ts`);

/**
 * Bun watches the server's code, but not files that a plugin has changed, which are all with JSX.
 * It does watch this file, so a new version of it makes Bun run everything again.
 */
export async function watchSignal(): Promise<void> {
  if (!(await Bun.file(signal).exists())) {
    await runAgain();
    process.on("exit", () => void Bun.file(signal).delete());
  }
  await import(signal);
}

/** Runs the server's code again, with every file as it is now. */
export async function runAgain(): Promise<void> {
  await Bun.write(signal, `export const time = ${performance.now()};\n`);
}

/** Whether the server runs a file that Bun does not watch by itself. */
export function isUnwatched(path: string): boolean {
  return path.endsWith(".tsx") && path in require.cache;
}
