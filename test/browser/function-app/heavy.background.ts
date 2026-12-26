import { runOn } from "@harpy/harpy";

/** Only this copy of the code may contain it. */
const SECRET_OF_THE_WORKER = "only-in-functions";

export interface Row {
  readonly id: number;
}

/** Keeps a processor busy, and says where and when. */
export const work = runOn.background((ms: number, rows: readonly Row[]) => {
  const start = performance.timeOrigin + performance.now();
  while (performance.timeOrigin + performance.now() < start + ms);
  return { start, sum: rows.reduce((sum, { id }) => sum + id, 0), inPage: "document" in globalThis, note: SECRET_OF_THE_WORKER };
});

export const fail = runOn.background(async (reason: string): Promise<never> => {
  throw new RangeError(reason);
});
