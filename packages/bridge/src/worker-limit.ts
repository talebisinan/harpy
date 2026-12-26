const MAX_WORKERS = 4;

/** How many workers to run at once. Leaves a processor to the page. */
export function workerLimit(): number {
  return Math.max(1, Math.min(MAX_WORKERS, (navigator.hardwareConcurrency || 2) - 1));
}
