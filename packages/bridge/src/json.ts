/** Whether `value` is the same after it was turned into JSON and back. Dates and maps, for example, are not. */
export function isJson(value: unknown): boolean {
  return value === undefined || isSame(value, JSON.parse(JSON.stringify(value) ?? "null"));
}

function isSame(value: unknown, copy: unknown): boolean {
  if (typeof value !== "object" || value === null) return Object.is(value, copy) || (value === 0 && copy === 0);
  if (typeof copy !== "object" || copy === null || Array.isArray(value) !== Array.isArray(copy)) return false;
  const isPlain = Array.isArray(value) || [Object.prototype, null].includes(Object.getPrototypeOf(value));
  // JSON leaves out what is undefined, and nobody can tell the difference by reading it.
  const keys = Object.keys(value).filter(key => (value as Record<string, unknown>)[key] !== undefined);
  return isPlain && keys.length === Object.keys(copy).length &&
    keys.every(key => isSame((value as Record<string, unknown>)[key], (copy as Record<string, unknown>)[key]));
}
