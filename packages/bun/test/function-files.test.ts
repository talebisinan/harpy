import { runOn } from "@harpy/harpy";
import { expect, test } from "bun:test";
import { readFunctionFile } from "../src/function-files.ts";

const read = (source: string) => [...readFunctionFile("/app/math.background.ts", source, "math.background.ts").functions];

test("finds functions and leaves types alone", () => {
  expect(read("const x = 1; export type A = 1; export interface B {} export const sum = runOn.background(() => x);")).toEqual([
    ["sum", "math.background.ts#sum"],
  ]);
});

test("explains what it cannot support", () => {
  for (const source of ["export function a() {}", "export const a = 1;", "export default 1;", "export const a = runOn.page(() => 1);", 'export * from "./b";']) {
    expect(() => read(source)).toThrow("may only export functions");
  }
});

test("on the server a background function runs in place", async () => {
  const double = runOn.background((n: number) => n * 2);
  expect(await double(4)).toBe(8);
});
